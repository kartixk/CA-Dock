"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Drawer } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, messageOf } from "@/lib/api";
import {
  describe,
  NODE_STATUS,
  options,
  showDate,
  type Activity,
  type Checklist,
  type ChecklistNode,
  type Project,
} from "@/lib/work";
import { Graph, StatusMark } from "./graph";

const STAGES: Record<string, string> = {
  COLLECT: "Collect documents",
  PREPARE: "Prepare",
  REVIEW: "Review",
  FILE: "File",
  CLOSE: "Close",
};
const SUMMARY = [
  ["DOCUMENT", "Documents"],
  ["PROCESS", "Checks"],
  ["FINAL", "Filing"],
] as const;

/** S17 Checklist tab: graph or list, with a side panel per item. */
export function ChecklistTab({ project, canOverride }: { project: Project; canOverride: boolean }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [view, setView] = useState<"graph" | "list">("graph");
  const [openKey, setOpenKey] = useState<string>();
  // Set when a tick was refused for want of a document, so the panel asks for a reason.
  const [refusedKey, setRefusedKey] = useState<string>();
  const checklist = useQuery({
    queryKey: ["checklist", project.id],
    queryFn: () => api<Checklist>(`/projects/${project.id}/nodes`),
  });

  const waiting = queryState(checklist);
  if (waiting) return waiting;
  const data = checklist.data!;
  if (!data.nodes.length) return <EmptyState message="This project has no checklist." />;
  const open = data.nodes.find((n) => n.key === openKey);

  /** A tick that the rules refuse opens the panel, where the reason can be seen or given. */
  async function tick(node: ChecklistNode) {
    try {
      await api(`/projects/${project.id}/nodes/${node.key}`, "PATCH", {
        status: node.status === "DONE" ? "PENDING" : "DONE",
      });
      await queries.invalidateQueries();
    } catch (error) {
      toast(messageOf(error));
      if (error instanceof ApiError && error.code === "NEEDS_DOCUMENT") {
        setRefusedKey(node.key);
        setOpenKey(node.key);
      }
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-6">
        {SUMMARY.map(([type, label]) => {
          const counted = data.nodes.filter(
            (n) => n.type === type && n.status !== "NOT_APPLICABLE",
          );
          return (
            <span key={type}>
              {label}{" "}
              <span className="font-mono">
                {counted.filter((n) => n.status === "DONE").length} / {counted.length}
              </span>
            </span>
          );
        })}
        <Button
          variant="secondary"
          className="ml-auto"
          onClick={() => setView(view === "graph" ? "list" : "graph")}
        >
          {view === "graph" ? "List view" : "Graph view"}
        </Button>
      </div>

      {view === "graph" ? (
        <Graph data={data} onOpen={setOpenKey} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="w-8">Done</Th>
              <Th>Item</Th>
              <Th>Status</Th>
              <Th>Documents</Th>
              <Th>Done by</Th>
              <Th>Done on</Th>
            </tr>
          </thead>
          {Object.entries(STAGES).map(([stage, label]) => {
            const nodes = data.nodes.filter((n) => n.stage === stage);
            return (
              nodes.length > 0 && (
                <tbody key={stage}>
                  <tr className="border-b border-grey-85">
                    <th colSpan={6} className="h-8 px-3 text-label tracking-wider uppercase">
                      {label}
                    </th>
                  </tr>
                  {nodes.map((n) => (
                    <Tr key={n.key}>
                      <Td>
                        <Checkbox
                          aria-label={`Done: ${n.label}`}
                          checked={n.status === "DONE"}
                          disabled={n.status === "NOT_APPLICABLE"}
                          onCheckedChange={() => tick(n)}
                        />
                      </Td>
                      <Td>
                        <button
                          type="button"
                          className="text-left hover:underline"
                          onClick={() => setOpenKey(n.key)}
                        >
                          {n.label}
                        </button>
                      </Td>
                      <Td>{NODE_STATUS[n.status]}</Td>
                      <Td mono>{n.documents.length}</Td>
                      <Td>{n.doneBy ?? "-"}</Td>
                      <Td mono>{showDate(n.doneAt)}</Td>
                    </Tr>
                  ))}
                </tbody>
              )
            );
          })}
        </Table>
      )}

      <Drawer
        trigger={<span />}
        width={360}
        title={open?.label ?? ""}
        open={Boolean(open)}
        onOpenChange={(next) => {
          if (next) return;
          setOpenKey(undefined);
          setRefusedKey(undefined);
        }}
      >
        {open && (
          <NodePanel
            key={open.key}
            project={project}
            node={open}
            data={data}
            canOverride={canOverride}
            refused={refusedKey === open.key}
          />
        )}
      </Drawer>
    </div>
  );
}

function NodePanel({
  project,
  node,
  data,
  canOverride,
  refused,
}: {
  project: Project;
  node: ChecklistNode;
  data: Checklist;
  canOverride: boolean;
  refused: boolean;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const [note, setNote] = useState(node.note);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [askReason, setAskReason] = useState(refused && canOverride);
  const [busy, setBusy] = useState(false);
  const url = `/projects/${project.id}/nodes/${node.key}`;
  const history = useQuery({
    queryKey: ["node-history", project.id, node.key],
    queryFn: () => api<Activity[]>(`${url}/history`),
  });

  async function save(change: object) {
    setError("");
    setBusy(true);
    try {
      await api(url, "PATCH", change);
      await queries.invalidateQueries();
      setAskReason(false);
      toast("Saved");
    } catch (err) {
      setError(messageOf(err));
      setAskReason(canOverride && err instanceof ApiError && err.code === "NEEDS_DOCUMENT");
    }
    setBusy(false);
  }

  const names = [...project.staff, ...(project.manager ? [project.manager] : [])]
    .map((p) => p.name)
    .join(", ");
  const waitingOn = node.waitingFor.map((k) => data.nodes.find((n) => n.key === k)?.label);

  return (
    <>
      <div>
        {node.hint && <p>{node.hint}</p>}
        <p className="text-grey-50">Responsible: {names || "Nobody assigned"}</p>
        {waitingOn.length > 0 && node.status !== "DONE" && (
          <p className="text-grey-50">Waiting for: {waitingOn.join(", ")}</p>
        )}
        {node.doneBy && (
          <p className="text-grey-50">
            Done by {node.doneBy} on <span className="font-mono">{showDate(node.doneAt)}</span>
          </p>
        )}
        {node.overrideReason && <p>Marked done without a document: {node.overrideReason}</p>}
      </div>

      <div role="group" aria-label="Status" className="grid grid-cols-2 gap-2">
        {options(NODE_STATUS).map(({ value, label }) => (
          <Button
            key={value}
            variant={node.status === value ? "primary" : "secondary"}
            aria-pressed={node.status === value}
            disabled={busy}
            onClick={() => save({ status: value })}
          >
            {label}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      {askReason && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ status: "DONE", overrideReason: reason });
          }}
        >
          <Field
            label="Reason (at least 3 letters)"
            error={
              reason.trim().length > 0 && reason.trim().length < 3
                ? "Write a little more, at least 3 letters."
                : undefined
            }
          >
            {(c) => (
              <Input
                {...c}
                autoFocus
                placeholder="For example: client has no investments"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" disabled={busy || reason.trim().length < 3}>
            Mark done anyway
          </Button>
        </form>
      )}

      {node.type === "DOCUMENT" && (
        <section>
          <h3 className="font-semibold">Documents</h3>
          {node.documents.length === 0 && <p className="text-grey-50">Nothing uploaded yet.</p>}
          <ul>
            {node.documents.map((d) => (
              <li key={d.id} className="flex justify-between gap-2 border-b border-grey-85 py-1">
                <span className="truncate font-mono text-sm">{d.name}</span>
                <Badge>{d.status}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-2">
        <Field label="Note">
          {(c) => <Textarea {...c} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        <Button
          variant="secondary"
          className="self-start"
          disabled={busy || note === node.note}
          onClick={() => save({ note })}
        >
          Save note
        </Button>
      </div>

      <section>
        <h3 className="flex items-center gap-2 font-semibold">
          <StatusMark status={node.status} /> History
        </h3>
        {queryState(history) ??
          (history.data!.length === 0 ? (
            <p className="text-grey-50">No changes yet.</p>
          ) : (
            <ul>
              {history.data!.map((h) => (
                <li key={h.id} className="border-b border-grey-85 py-1 text-sm">
                  {describe(h)}, <span className="font-mono text-xs">{showDate(h.at)}</span>
                </li>
              ))}
            </ul>
          ))}
      </section>
    </>
  );
}
