"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { api, messageOf } from "@/lib/api";
import { fileSize, showDate, type Checklist, type Doc } from "@/lib/work";

/** Preview and actions for one file. `rejecting` is controlled so the R key can open it. */
export function DocumentPanel({
  doc,
  canEdit,
  rejecting,
  setRejecting,
  onGone,
}: {
  doc: Doc;
  canEdit: boolean;
  rejecting: boolean;
  setRejecting: (open: boolean) => void;
  onGone?: () => void;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const [reason, setReason] = useState("");
  const viewable = doc.mime === "application/pdf" || doc.mime.startsWith("image/");
  const preview = useQuery({
    queryKey: ["preview", doc.id],
    queryFn: () => api<{ url: string }>(`/documents/${doc.id}/download?inline=1`),
    enabled: viewable,
    staleTime: 4 * 60_000,
  });
  const checklist = useQuery({
    queryKey: ["checklist", doc.project.id],
    queryFn: () => api<Checklist>(`/projects/${doc.project.id}/nodes`),
    enabled: canEdit,
  });

  async function act(run: () => Promise<unknown>, done: string) {
    try {
      await run();
      await queries.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "preview" });
      toast(done);
      return true;
    } catch (error) {
      toast(messageOf(error));
      return false;
    }
  }

  async function reject(e: React.FormEvent) {
    e.preventDefault();
    let emailed = false;
    const ok = await act(async () => {
      ({ emailed } = await api<{ emailed: boolean }>(`/documents/${doc.id}/reject`, "POST", {
        reason,
      }));
    }, "Rejected");
    if (!ok) return;
    if (!emailed) toast("The client has no email address, so no mail was sent");
    setRejecting(false);
    setReason("");
  }

  async function download() {
    try {
      const { url } = await api<{ url: string }>(`/documents/${doc.id}/download`);
      window.open(url, "_blank", "noopener");
    } catch (error) {
      toast(messageOf(error));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="truncate font-mono font-semibold">{doc.name}</p>
        <p className="text-grey-50">
          {doc.client}, {doc.uploadedBy}, <span className="font-mono">{showDate(doc.at)}</span>,{" "}
          <span className="font-mono">{fileSize(doc.size)}</span>
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <Badge>{doc.status}</Badge>
          {doc.scanStatus === "NOT_SCANNED" && <span className="text-xs">Not virus scanned</span>}
          {doc.rejectReason && <span className="text-xs">{doc.rejectReason}</span>}
        </p>
      </div>

      {viewable ? (
        (queryState(preview) ??
        (doc.mime === "application/pdf" ? (
          <iframe
            title={doc.name}
            src={preview.data!.url}
            className="h-96 w-full rounded border border-grey-85"
          />
        ) : (
          // A signed, short-lived address: the image optimiser must not cache it.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview.data!.url}
            alt={doc.name}
            className="max-h-96 w-full rounded border border-grey-85 object-contain"
          />
        )))
      ) : (
        <p className="rounded border border-grey-85 p-3">No preview for this type. Download it.</p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={doc.status === "ACCEPTED"}
          onClick={() => act(() => api(`/documents/${doc.id}/accept`, "POST"), "Accepted")}
        >
          Accept
        </Button>
        <Button variant="secondary" onClick={() => setRejecting(!rejecting)}>
          Reject
        </Button>
        <Button variant="secondary" onClick={download}>
          Download
        </Button>
        {canEdit && (
          <ConfirmDialog
            trigger={<Button variant="ghost">Delete</Button>}
            title="Delete this file?"
            description={doc.name}
            confirmLabel="Delete"
            onConfirm={async () => {
              if (await act(() => api(`/documents/${doc.id}`, "DELETE"), "Deleted")) onGone?.();
            }}
          />
        )}
      </div>

      {rejecting && (
        <form onSubmit={reject} className="flex flex-col gap-2">
          <Field label="Reason (the client sees this)">
            {(c) => (
              <Input {...c} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
            )}
          </Field>
          <Button type="submit" className="self-start" disabled={reason.trim().length < 3}>
            Reject file
          </Button>
        </form>
      )}

      {canEdit && checklist.data && (
        <Field label="Checklist item">
          {(c) => (
            <Select
              {...c}
              value={doc.nodeKey ?? "none"}
              onValueChange={(v) =>
                act(
                  () => api(`/documents/${doc.id}`, "PATCH", { nodeKey: v === "none" ? null : v }),
                  "Moved",
                )
              }
              options={[
                { value: "none", label: "Other documents" },
                ...checklist.data.nodes
                  .filter((n) => n.type === "DOCUMENT")
                  .map((n) => ({ value: n.key, label: n.label })),
              ]}
            />
          )}
        </Field>
      )}
    </div>
  );
}
