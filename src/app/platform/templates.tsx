"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer, Modal } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, SortHeader, Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, apiList, ApiError, messageOf, params } from "@/lib/api";
import { useDebounced } from "@/lib/query";
import { showDate } from "@/lib/work";
import type { Owner } from "./console";

type TemplateNode = {
  key: string;
  type: "DOCUMENT" | "PROCESS" | "FINAL";
  label: string;
  hint?: string;
  stage: string;
  required?: boolean;
};
type Template = {
  id: string;
  key: string;
  name: string;
  fy: string;
  version: number;
  statutoryDue: string | null;
  nodes: TemplateNode[];
  edges: [string, string][];
  verifiedBy: string | null;
  verifiedAt: string | null;
  _count: { projects: number };
};
type SortField = "key" | "fy" | "version";

const STAGES = ["COLLECT", "PREPARE", "REVIEW", "FILE", "CLOSE"];
const today = () => new Date().toISOString().slice(0, 10);

/** S40 Templates: new versions of the ready-made checklists, and the CA's sign-off. */
export function Templates({ owner }: { owner: Owner }) {
  const [text, setText] = useState("");
  const [verified, setVerified] = useState("all");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ field: SortField; direction: "asc" | "desc" }>({
    field: "key",
    direction: "asc",
  });
  const [viewing, setViewing] = useState<Template>();
  const [versioning, setVersioning] = useState<Template>();
  const [verifying, setVerifying] = useState<Template>();
  const q = useDebounced(text);
  const url = `/platform/templates${params({ q, verified, page, sort: `${sort.field}:${sort.direction}` })}`;
  const list = useQuery({
    queryKey: ["platform", "templates", url],
    queryFn: () => apiList<Template>(url),
    placeholderData: keepPreviousData,
  });

  const header = (field: SortField, label: string) => (
    <SortHeader
      label={label}
      direction={sort.field === field ? sort.direction : undefined}
      onSort={() => {
        setSort({
          field,
          direction: sort.field === field && sort.direction === "asc" ? "desc" : "asc",
        });
        setPage(1);
      }}
    />
  );
  const filter = (apply: () => void) => {
    apply();
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-grey-50">
        A checklist is never edited once firms use it. Change it by adding a new version, then mark
        that version verified with the CA&apos;s name and date.
      </p>
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search templates"
          placeholder="Name or service"
          className="max-w-xs"
          value={text}
          onChange={(e) => filter(() => setText(e.target.value))}
        />
        <Select
          aria-label="Verification"
          className="w-44"
          value={verified}
          onValueChange={(v) => filter(() => setVerified(v))}
          options={[
            { value: "all", label: "Any" },
            { value: "yes", label: "Verified" },
            { value: "no", label: "Not verified" },
          ]}
        />
      </div>

      {queryState(list) ??
        (list.data!.data.length === 0 ? (
          <EmptyState
            message={q || verified !== "all" ? "No templates match." : "No templates yet."}
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {header("key", "Service")}
                  <Th>Name</Th>
                  {header("fy", "Year")}
                  {header("version", "Version")}
                  <Th className="text-right">Items</Th>
                  <Th className="text-right">Projects</Th>
                  <Th>Verification</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.data.map((t) => (
                  <Tr key={t.id}>
                    <Td mono className="text-sm">
                      {t.key}
                    </Td>
                    <Td className="font-semibold">{t.name}</Td>
                    <Td mono className="whitespace-nowrap">
                      {t.fy}
                    </Td>
                    <Td numeric>{t.version}</Td>
                    <Td numeric>{t.nodes.length}</Td>
                    <Td numeric>{t._count.projects}</Td>
                    <Td>
                      {t.verifiedAt ? (
                        <span className="inline-flex items-center gap-2">
                          <Badge>Verified</Badge>
                          <span className="text-sm">
                            {t.verifiedBy},{" "}
                            <span className="font-mono">{showDate(t.verifiedAt)}</span>
                          </span>
                        </span>
                      ) : (
                        <Badge className="border-grey-50 text-grey-50">Not verified</Badge>
                      )}
                    </Td>
                    <Td>
                      <Button variant="ghost" onClick={() => setViewing(t)}>
                        View
                      </Button>
                      <Button variant="ghost" onClick={() => setVersioning(t)}>
                        New version
                      </Button>
                      {!t.verifiedAt && (
                        <Button variant="secondary" onClick={() => setVerifying(t)}>
                          Verify
                        </Button>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={25} total={list.data!.meta.total} onPage={setPage} />
          </>
        ))}

      <Drawer
        trigger={<span />}
        title={viewing ? `${viewing.name}, ${viewing.fy}, v${viewing.version}` : ""}
        open={Boolean(viewing)}
        onOpenChange={(open) => !open && setViewing(undefined)}
      >
        {viewing && <TemplateView template={viewing} />}
      </Drawer>
      <Modal
        trigger={<span />}
        title={versioning ? `New version of ${versioning.name}` : ""}
        open={Boolean(versioning)}
        onOpenChange={(open) => !open && setVersioning(undefined)}
      >
        {versioning && (
          <NewVersion
            key={versioning.id}
            owner={owner}
            from={versioning}
            onDone={() => setVersioning(undefined)}
          />
        )}
      </Modal>
      <Modal
        trigger={<span />}
        title={verifying ? `Verify ${verifying.name}, v${verifying.version}` : ""}
        open={Boolean(verifying)}
        onOpenChange={(open) => !open && setVerifying(undefined)}
      >
        {verifying && (
          <Verify owner={owner} template={verifying} onDone={() => setVerifying(undefined)} />
        )}
      </Modal>
    </div>
  );
}

function TemplateView({ template }: { template: Template }) {
  const label = (key: string) => template.nodes.find((n) => n.key === key)?.label ?? key;
  return (
    <div className="flex flex-col gap-4">
      {template.statutoryDue && (
        <p>
          Statutory due date <span className="font-mono">{showDate(template.statutoryDue)}</span>
        </p>
      )}
      {template.nodes.length === 0 && <p className="text-grey-50">This version has no items.</p>}
      {STAGES.map((stage) => {
        const nodes = template.nodes.filter((n) => n.stage === stage);
        if (!nodes.length) return null;
        return (
          <section key={stage}>
            <h3 className="text-label font-semibold tracking-wider text-grey-50 uppercase">
              {stage}
            </h3>
            <ul className="mt-1 rounded border border-grey-85">
              {nodes.map((n) => (
                <li
                  key={n.key}
                  className="flex flex-col gap-0.5 border-b border-grey-85 px-3 py-2 last:border-b-0"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{n.label}</span>
                    <span className="font-mono text-xs">
                      {n.type}
                      {n.required ? ", required" : ""}
                    </span>
                  </span>
                  <span className="font-mono text-xs text-grey-50">{n.key}</span>
                  {n.hint && <span className="text-sm">{n.hint}</span>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {template.edges.length > 0 && (
        <section>
          <h3 className="text-label font-semibold tracking-wider text-grey-50 uppercase">Order</h3>
          <ul className="mt-1 rounded border border-grey-85">
            {template.edges.map(([from, to]) => (
              <li
                key={`${from}>${to}`}
                className="border-b border-grey-85 px-3 py-1 text-sm last:border-b-0"
              >
                {label(from)} before {label(to)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function NewVersion({ owner, from, onDone }: { owner: Owner; from: Template; onDone: () => void }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [values, setValues] = useState({
    name: from.name,
    fy: from.fy,
    statutoryDue: from.statutoryDue?.slice(0, 10) ?? "",
    nodes: JSON.stringify(from.nodes, null, 2),
    edges: JSON.stringify(from.edges),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    let nodes: unknown;
    let edges: unknown;
    try {
      nodes = JSON.parse(values.nodes);
    } catch {
      return setErrors({ nodes: "This is not valid JSON" });
    }
    try {
      edges = JSON.parse(values.edges);
    } catch {
      return setErrors({ edges: "This is not valid JSON" });
    }
    setBusy(true);
    try {
      const made = await api<{ version: number }>(
        "/platform/templates",
        "POST",
        {
          key: from.key,
          name: values.name,
          fy: values.fy,
          statutoryDue: values.statutoryDue || null,
          nodes,
          edges,
        },
        { "X-CSRF-Token": owner.csrfToken },
      );
      await queries.invalidateQueries({ queryKey: ["platform", "templates"] });
      toast(`Version ${made.version} added. It is not verified yet.`);
      onDone();
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      setErrors(Object.keys(fields).length ? fields : { form: messageOf(error) });
      setBusy(false);
    }
  }

  const text = (key: "name" | "fy", label: string, helper?: string) => (
    <Field label={label} error={errors[key]} helper={helper}>
      {(c) => (
        <Input
          {...c}
          value={values[key]}
          onChange={(e) => setValues({ ...values, [key]: e.target.value })}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <p>
        Service <span className="font-mono">{from.key}</span>. Starts from version {from.version};
        the new version number is set for you.
      </p>
      {text("name", "Name")}
      {text("fy", "Financial year", "Like 2026-27")}
      <Field label="Statutory due date (optional)" error={errors.statutoryDue}>
        {(c) => (
          <Input
            {...c}
            type="date"
            className="w-44 font-mono"
            value={values.statutoryDue}
            onChange={(e) => setValues({ ...values, statutoryDue: e.target.value })}
          />
        )}
      </Field>
      <Field
        label="Items (JSON)"
        error={errors.nodes}
        helper="Each item: key, type (DOCUMENT, PROCESS or FINAL), label, stage, optional hint and required. Exactly one FINAL."
      >
        {(c) => (
          <Textarea
            {...c}
            rows={10}
            spellCheck={false}
            className="font-mono text-sm"
            value={values.nodes}
            onChange={(e) => setValues({ ...values, nodes: e.target.value })}
          />
        )}
      </Field>
      <Field
        label="Order (JSON)"
        error={errors.edges}
        helper='Pairs of item keys, the first before the second: [["sales_register","itc_reconciliation"]]'
      >
        {(c) => (
          <Textarea
            {...c}
            rows={4}
            spellCheck={false}
            className="font-mono text-sm"
            value={values.edges}
            onChange={(e) => setValues({ ...values, edges: e.target.value })}
          />
        )}
      </Field>
      {errors.form && (
        <p role="alert" className="text-error">
          {errors.form}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={busy}>
        Add version
      </Button>
    </form>
  );
}

function Verify({
  owner,
  template,
  onDone,
}: {
  owner: Owner;
  template: Template;
  onDone: () => void;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const [by, setBy] = useState("");
  const [on, setOn] = useState(today());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await api(
        `/platform/templates/${template.id}/verify`,
        "POST",
        { verifiedBy: by, verifiedOn: on },
        { "X-CSRF-Token": owner.csrfToken },
      );
      await queries.invalidateQueries({ queryKey: ["platform", "templates"] });
      toast("Marked verified");
      onDone();
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      setErrors(Object.keys(fields).length ? fields : { form: messageOf(error) });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <p>
        Only mark this verified after the CA has checked every item and the order. A verified
        version cannot be changed; add a new version instead.
      </p>
      <Field label="CA's name" error={errors.verifiedBy}>
        {(c) => <Input {...c} autoFocus value={by} onChange={(e) => setBy(e.target.value)} />}
      </Field>
      <Field label="Date checked" error={errors.verifiedOn}>
        {(c) => (
          <Input
            {...c}
            type="date"
            max={today()}
            className="w-44 font-mono"
            value={on}
            onChange={(e) => setOn(e.target.value)}
          />
        )}
      </Field>
      {errors.form && (
        <p role="alert" className="text-error">
          {errors.form}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={busy}>
        Mark verified
      </Button>
    </form>
  );
}
