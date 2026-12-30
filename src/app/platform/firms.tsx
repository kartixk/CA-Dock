"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Modal } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, SortHeader, Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, apiList, ApiError, messageOf, params } from "@/lib/api";
import { useDebounced } from "@/lib/query";
import { fileSize, showDate } from "@/lib/work";
import type { Owner } from "./console";

type Firm = {
  id: string;
  name: string;
  plan: string;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  adminEmail: string | null;
  adminInvited: boolean;
  users: number;
  clients: number;
  projects: number;
  tasks: number;
  documents: number;
  storageBytes: number;
  lastActivityAt: string | null;
};
const PLANS = ["STARTER", "GROWTH", "PRO"];
// A firm may already hold an older free-text plan; keep it selectable.
const planOptions = (current: string) =>
  (PLANS.includes(current) ? PLANS : [current, ...PLANS]).map((p) => ({ value: p, label: p }));

type SortField = "name" | "plan" | "status" | "createdAt";

const COUNTS = [
  ["users", "Users"],
  ["clients", "Clients"],
  ["projects", "Projects"],
  ["tasks", "Tasks"],
  ["documents", "Files"],
] as const;

export type NewFirmStart = {
  name: string;
  adminName: string;
  adminEmail: string;
  requestId?: string;
};

export function Firms({
  owner,
  onSignedOut,
  start,
  onStartDone,
}: {
  owner: Owner;
  onSignedOut: () => void;
  /** Set when a demo request is being turned into a firm. */
  start?: NewFirmStart;
  onStartDone: () => void;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const [text, setText] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Firm>();
  const [sort, setSort] = useState<{ field: SortField; direction: "asc" | "desc" }>({
    field: "createdAt",
    direction: "desc",
  });
  const q = useDebounced(text);
  const url = `/platform/firms${params({ q, status, page, sort: `${sort.field}:${sort.direction}` })}`;
  const list = useQuery({
    queryKey: ["platform", "firms", url],
    queryFn: () => apiList<Firm>(url),
    placeholderData: keepPreviousData,
  });
  const csrf = { "X-CSRF-Token": owner.csrfToken };
  const closeForm = () => {
    setCreating(false);
    onStartDone();
  };

  async function act(run: () => Promise<unknown>, done: string) {
    try {
      await run();
      await queries.invalidateQueries({ queryKey: ["platform", "firms"] });
      toast(done);
    } catch (error) {
      toast(messageOf(error));
      if (error instanceof ApiError && error.status === 401) onSignedOut();
    }
  }
  const change = (firm: Firm, body: object, done: string) =>
    act(() => api(`/platform/firms/${firm.id}`, "PATCH", body, csrf), done);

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

  return (
    <div className="flex flex-col gap-3">
      <Button className="self-end" onClick={() => setCreating(true)}>
        New firm
      </Button>

      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search firms"
          placeholder="Firm name"
          className="max-w-xs"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Status"
          className="w-44"
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "Any status" },
            { value: "ACTIVE", label: "Active" },
            { value: "SUSPENDED", label: "Suspended" },
          ]}
        />
      </div>

      {queryState(list) ??
        (list.data!.data.length === 0 ? (
          <EmptyState message={q || status !== "all" ? "No firms match." : "No firms yet."} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {header("name", "Firm")}
                  <Th>Admin</Th>
                  {header("plan", "Plan")}
                  {header("status", "Status")}
                  {COUNTS.map(([key, label]) => (
                    <Th key={key} className="text-right">
                      {label}
                    </Th>
                  ))}
                  <Th className="text-right">Storage</Th>
                  <Th>Last activity</Th>
                  {header("createdAt", "Created")}
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.data.map((f) => (
                  <Tr key={f.id}>
                    <Td className="font-semibold">{f.name}</Td>
                    <Td>
                      <span className="font-mono text-sm">{f.adminEmail ?? "-"}</span>
                      {f.adminInvited && (
                        <Button
                          variant="ghost"
                          className="underline"
                          onClick={() =>
                            act(
                              () => api(`/platform/firms/${f.id}/invite`, "POST", undefined, csrf),
                              "Invite sent again",
                            )
                          }
                        >
                          Resend invite
                        </Button>
                      )}
                    </Td>
                    <Td>
                      <PlanCell
                        key={f.plan}
                        firm={f}
                        onSave={(plan) => change(f, { plan }, "Plan changed")}
                      />
                    </Td>
                    <Td>
                      <Badge>{f.status}</Badge>
                    </Td>
                    {COUNTS.map(([key]) => (
                      <Td key={key} numeric>
                        {f[key]}
                      </Td>
                    ))}
                    <Td numeric>{f.storageBytes ? fileSize(f.storageBytes) : "0 KB"}</Td>
                    <Td mono>{showDate(f.lastActivityAt)}</Td>
                    <Td mono>{showDate(f.createdAt)}</Td>
                    <Td>
                      <Button variant="ghost" onClick={() => setEditing(f)}>
                        Edit
                      </Button>
                      {f.status === "ACTIVE" && f.adminEmail && !f.adminInvited && (
                        <ConfirmDialog
                          trigger={<Button variant="ghost">Reset password</Button>}
                          title={`Send a password reset email to ${f.adminEmail}?`}
                          description="The admin gets a link that is valid for 1 hour and works once. Their current password keeps working until they choose a new one."
                          confirmLabel="Send email"
                          onConfirm={() =>
                            void act(
                              () =>
                                api(
                                  `/platform/firms/${f.id}/reset-password`,
                                  "POST",
                                  undefined,
                                  csrf,
                                ),
                              `Reset email sent to ${f.adminEmail}`,
                            )
                          }
                        />
                      )}
                      {f.status === "ACTIVE" ? (
                        <ConfirmDialog
                          trigger={<Button variant="ghost">Suspend</Button>}
                          title={`Suspend ${f.name}?`}
                          description="Its users are logged out and its upload links stop working until you reactivate it."
                          confirmLabel="Suspend"
                          onConfirm={() =>
                            void change(f, { status: "SUSPENDED" }, "Firm suspended")
                          }
                        />
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={() => change(f, { status: "ACTIVE" }, "Firm reactivated")}
                        >
                          Reactivate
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

      <Modal
        trigger={<span />}
        title={editing ? `Edit ${editing.name}` : ""}
        open={Boolean(editing)}
        onOpenChange={(next) => !next && setEditing(undefined)}
      >
        {editing && (
          <EditFirm
            key={editing.id}
            firm={editing}
            csrf={csrf}
            onDone={async (message) => {
              setEditing(undefined);
              await queries.invalidateQueries({ queryKey: ["platform", "firms"] });
              toast(message);
            }}
          />
        )}
      </Modal>

      <Modal
        trigger={<span />}
        title="New firm"
        open={creating || Boolean(start)}
        onOpenChange={(next) => !next && closeForm()}
      >
        <NewFirm
          csrf={csrf}
          start={start}
          onDone={async (invited) => {
            if (start?.requestId) {
              await api(
                `/platform/demo-requests/${start.requestId}`,
                "PATCH",
                { status: "CONTACTED" },
                csrf,
              ).catch(() => null);
            }
            closeForm();
            await queries.invalidateQueries({ queryKey: ["platform", "demos"] });
            await queries.invalidateQueries({ queryKey: ["platform", "firms"] });
            toast(invited ? "Firm created and invite sent" : "Firm created. Invite mail failed.");
          }}
        />
      </Modal>
    </div>
  );
}

function PlanCell({ firm, onSave }: { firm: Firm; onSave: (plan: string) => void }) {
  const [plan, setPlan] = useState(firm.plan);
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(plan);
      }}
    >
      <Select
        aria-label={`Plan of ${firm.name}`}
        className="w-32 font-mono"
        value={plan}
        onValueChange={setPlan}
        options={planOptions(firm.plan)}
      />
      {plan !== firm.plan && (
        <Button type="submit" variant="secondary">
          Save
        </Button>
      )}
    </form>
  );
}

function EditFirm({
  firm,
  csrf,
  onDone,
}: {
  firm: Firm;
  csrf: Record<string, string>;
  onDone: (message: string) => Promise<void>;
}) {
  const [values, setValues] = useState({
    name: firm.name,
    plan: firm.plan,
    adminEmail: firm.adminEmail ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const emailChanged = firm.adminInvited && values.adminEmail.trim() !== (firm.adminEmail ?? "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    const body = {
      ...(values.name !== firm.name && { name: values.name }),
      ...(values.plan !== firm.plan && { plan: values.plan }),
      ...(emailChanged && { adminEmail: values.adminEmail.trim() }),
    };
    if (!Object.keys(body).length) return setErrors({ form: "Nothing has changed." });
    setBusy(true);
    try {
      const done = await api<{ invited?: boolean }>(
        `/platform/firms/${firm.id}`,
        "PATCH",
        body,
        csrf,
      );
      await onDone(
        done.invited === undefined
          ? "Saved"
          : done.invited
            ? "Saved. Invite sent to the new address"
            : "Saved. The invite mail failed; use Resend invite",
      );
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      setErrors(Object.keys(fields).length ? fields : { form: messageOf(error) });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <Field label="Firm name" error={errors.name}>
        {(c) => (
          <Input
            {...c}
            value={values.name}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
          />
        )}
      </Field>
      <Field label="Plan" error={errors.plan}>
        {(c) => (
          <Select
            {...c}
            className="font-mono"
            value={values.plan}
            onValueChange={(plan) => setValues({ ...values, plan })}
            options={planOptions(firm.plan)}
          />
        )}
      </Field>
      <Field
        label="Admin email"
        error={errors.adminEmail}
        helper={
          firm.adminInvited
            ? "The admin has not joined yet. A new address gets a fresh invite and the old link stops working."
            : "The admin has joined and changes their own email."
        }
      >
        {(c) => (
          <Input
            {...c}
            type="email"
            disabled={!firm.adminInvited}
            value={values.adminEmail}
            onChange={(e) => setValues({ ...values, adminEmail: e.target.value })}
          />
        )}
      </Field>
      {errors.form && (
        <p role="alert" className="text-error">
          {errors.form}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={busy}>
        Save changes
      </Button>
    </form>
  );
}

function NewFirm({
  csrf,
  start,
  onDone,
}: {
  csrf: Record<string, string>;
  start?: NewFirmStart;
  onDone: (invited: boolean) => Promise<void>;
}) {
  const [values, setValues] = useState({
    name: start?.name ?? "",
    adminName: start?.adminName ?? "",
    adminEmail: start?.adminEmail ?? "",
    plan: "STARTER",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      const made = await api<{ invited: boolean }>("/platform/firms", "POST", values, csrf);
      await onDone(made.invited);
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      setErrors(Object.keys(fields).length ? fields : { form: messageOf(error) });
      setBusy(false);
    }
  }

  const field = (key: "name" | "adminName" | "adminEmail", label: string, type = "text") => (
    <Field label={label} error={errors[key]}>
      {(c) => (
        <Input
          {...c}
          type={type}
          value={values[key]}
          onChange={(e) => setValues({ ...values, [key]: e.target.value })}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      {field("name", "Firm name")}
      {field("adminName", "Admin name")}
      {field("adminEmail", "Admin email", "email")}
      <Field label="Plan" error={errors.plan}>
        {(c) => (
          <Select
            {...c}
            className="font-mono"
            value={values.plan}
            onValueChange={(plan) => setValues({ ...values, plan })}
            options={planOptions("STARTER")}
          />
        )}
      </Field>
      {errors.form && (
        <p role="alert" className="text-error">
          {errors.form}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={busy}>
        Create firm and send invite
      </Button>
    </form>
  );
}
