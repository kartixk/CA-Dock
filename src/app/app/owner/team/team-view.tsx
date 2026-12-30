"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, X } from "lucide-react";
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
import { api, ApiError, apiList, messageOf, params } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useDebounced } from "@/lib/query";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { showDateTime } from "@/lib/work";

type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "ACTIVE" | "INVITED" | "SUSPENDED";
  lastLoginAt: string | null;
  openTasks: number;
};
const STATUS = { ACTIVE: "Active", INVITED: "Invited", SUSPENDED: "Suspended" };
const PAGE_SIZE = 25;

/** S35. Invite, change role, suspend (ends their sessions at once), resend invite. */
export function TeamView() {
  const me = useMe();
  const toast = useToast();
  const queries = useQueryClient();
  const [text, setText] = useState("");
  const [sort, setSort] = useState({ field: "name", direction: "asc" as "asc" | "desc" });
  const [page, setPage] = useState(1);
  const [inviting, setInviting] = useState(false);
  const q = useDebounced(text);
  const url = `/users${params({ q, page, pageSize: PAGE_SIZE, sort: `${sort.field}:${sort.direction}` })}`;
  const list = useQuery({
    queryKey: ["team", url],
    queryFn: () => apiList<Member>(url),
    placeholderData: keepPreviousData,
  });
  const refresh = () => queries.invalidateQueries({ queryKey: ["team"] });
  async function act(run: () => Promise<unknown>, done: string) {
    try {
      await run();
      await refresh();
      toast(done);
    } catch (error) {
      toast(messageOf(error));
    }
  }
  const header = (field: string, label: string) => (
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
  const waiting = queryState(list);
  const rows = list.data?.data ?? [];

  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">Team</h1>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-64">
          <Search
            size={16}
            strokeWidth={1.5}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-grey-50"
          />
          <Input
            aria-label="Search team"
            placeholder="Name or email"
            className="pl-8"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
            }}
          />
          {text && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setText("")}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-grey-50 hover:text-ink"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          )}
        </div>
        <Button className="ml-auto" onClick={() => setInviting(true)}>
          <Plus size={16} strokeWidth={1.5} /> Invite member
        </Button>
      </div>

      {waiting ??
        (rows.length === 0 ? (
          <EmptyState message={q ? "No one matches." : "No team members yet."} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {header("name", "Name")}
                  {header("email", "Email")}
                  {header("role", "Role")}
                  {header("status", "Status")}
                  {header("lastLoginAt", "Last login")}
                  <Th className="text-right">Open tasks</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => {
                  const self = m.id === me.userId;
                  return (
                    <Tr key={m.id}>
                      <Td>
                        {m.name}
                        {self && <span className="text-grey-50"> (you)</span>}
                      </Td>
                      <Td>{m.email}</Td>
                      <Td>
                        <Select
                          aria-label={`Role of ${m.name}`}
                          className="h-7 w-32"
                          value={m.role}
                          onValueChange={(role) =>
                            void act(() => api(`/users/${m.id}`, "PATCH", { role }), "Role changed")
                          }
                          options={(["ADMIN", "MANAGER", "STAFF"] as Role[]).map((r) => ({
                            value: r,
                            label: ROLE_LABEL[r],
                          }))}
                        />
                      </Td>
                      <Td>
                        <Badge
                          className={m.status === "ACTIVE" ? "" : "border-grey-50 text-grey-50"}
                        >
                          {STATUS[m.status]}
                        </Badge>
                      </Td>
                      <Td mono>{m.lastLoginAt ? showDateTime(m.lastLoginAt) : "-"}</Td>
                      <Td numeric>{m.openTasks}</Td>
                      <Td className="text-right whitespace-nowrap">
                        {m.status === "INVITED" && (
                          <Button
                            variant="ghost"
                            className="h-7"
                            onClick={() =>
                              void act(
                                () => api(`/users/${m.id}/resend-invite`, "POST"),
                                "Invite sent again",
                              )
                            }
                          >
                            Resend invite
                          </Button>
                        )}
                        {m.status === "SUSPENDED" && (
                          <Button
                            variant="ghost"
                            className="h-7"
                            onClick={() =>
                              void act(
                                () => api(`/users/${m.id}/reactivate`, "POST"),
                                "Member is active again",
                              )
                            }
                          >
                            Reactivate
                          </Button>
                        )}
                        {m.status === "ACTIVE" && !self && (
                          <ConfirmDialog
                            trigger={
                              <Button variant="ghost" className="h-7">
                                Reset password
                              </Button>
                            }
                            title={`Send a password reset email to ${m.name}?`}
                            description={`The link goes to ${m.email}, is valid for 1 hour and works once. Their current password keeps working until they choose a new one.`}
                            confirmLabel="Send email"
                            onConfirm={() =>
                              void act(
                                () => api(`/users/${m.id}/reset-password`, "POST"),
                                `Reset email sent to ${m.email}`,
                              )
                            }
                          />
                        )}
                        {m.status === "ACTIVE" && !self && (
                          <ConfirmDialog
                            trigger={
                              <Button variant="ghost" className="h-7">
                                Suspend
                              </Button>
                            }
                            title={`Suspend ${m.name}?`}
                            description="They are logged out at once and cannot sign in until you reactivate them."
                            confirmLabel="Suspend"
                            onConfirm={() =>
                              void act(
                                () => api(`/users/${m.id}/suspend`, "POST"),
                                "Member suspended",
                              )
                            }
                          />
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={list.data?.meta.total ?? 0}
              onPage={setPage}
            />
          </>
        ))}
      <InviteModal open={inviting} onOpenChange={setInviting} onDone={() => void refresh()} />
    </div>
  );
}

function InviteModal({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"MANAGER" | "STAFF">("STAFF");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await api("/users/invite", "POST", { name, email, role });
      toast("Invite sent");
      setName("");
      setEmail("");
      onOpenChange(false);
      onDone();
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length) setErrors(error.fields);
      else toast(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal trigger={<span />} open={open} onOpenChange={onOpenChange} title="Invite member">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Field label="Name" error={errors.name}>
          {(c) => <Input {...c} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Email" error={errors.email}>
          {(c) => (
            <Input {...c} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <Field
          label="Role"
          helper="Managers assign work and see the whole firm. Staff see their own work."
        >
          {(c) => (
            <Select
              {...c}
              value={role}
              onValueChange={(v) => setRole(v as "MANAGER" | "STAFF")}
              options={[
                { value: "STAFF", label: "Staff" },
                { value: "MANAGER", label: "Manager" },
              ]}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || name.trim().length < 2 || !email.includes("@")}>
            Send invite
          </Button>
        </div>
      </form>
    </Modal>
  );
}
