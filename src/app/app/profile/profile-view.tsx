"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, messageOf } from "@/lib/api";
import { clock, showIso, todayIso, type Leave } from "@/lib/owner";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { showDate } from "@/lib/work";

type Profile = {
  name: string;
  email: string;
  phone: string;
  role: Role;
  employeeCode: string | null;
};
type Login = {
  id: string;
  type: "LOGIN" | "LOGOUT" | "IDLE_TIMEOUT";
  at: string;
  ip: string | null;
  userAgent: string | null;
};
type MyLeave = { requests: Leave[]; approvedDaysThisYear: number };
const EVENT = { LOGIN: "Logged in", LOGOUT: "Logged out", IDLE_TIMEOUT: "Logged out (idle)" };

/** One bordered block with a title row, like the rest of the app. */
function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded border border-grey-85">
      <header className="flex h-10 items-center justify-between gap-2 border-b border-grey-85 bg-grey-95 px-3">
        <h2 className="font-semibold">{title}</h2>
        {aside}
      </header>
      <div className="flex flex-col gap-3 p-3">{children}</div>
    </section>
  );
}

/** S37. Everything here is about the signed-in person only. */
export function ProfileView() {
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/profile") });
  const waiting = queryState(profile);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="sr-only">Profile</h1>
      {waiting ?? (
        <>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-4 max-lg:grid-cols-1">
            <Details profile={profile.data!} />
            <LeaveSection />
          </div>
          <Logins />
        </>
      )}
    </div>
  );
}

function Details({ profile }: { profile: Profile }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setErrors({});
    try {
      await api("/profile", "PATCH", { name, phone });
      await queries.invalidateQueries({ queryKey: ["profile"] });
      await queries.invalidateQueries({ queryKey: ["me"] });
      toast("Saved");
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length) setErrors(error.fields);
      else toast(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="My details" aside={<Badge>{ROLE_LABEL[profile.role]}</Badge>}>
      <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
        <Field label="Name" error={errors.name}>
          {(c) => <Input {...c} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Phone" error={errors.phone}>
          {(c) => (
            <Input
              {...c}
              className="font-mono"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Email" helper="You sign in with this email, so it cannot be changed here.">
        {(c) => <Input {...c} readOnly value={profile.email} className="bg-grey-95 text-grey-50" />}
      </Field>
      {profile.employeeCode && (
        <p className="text-grey-50">
          Employee code <span className="font-mono text-ink">{profile.employeeCode}</span>
        </p>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-grey-85 pt-3">
        <ConfirmDialog
          trigger={<Button variant="secondary">Log out of all devices</Button>}
          title="Log out of all devices?"
          description="You will have to sign in again everywhere."
          confirmLabel="Log out"
          onConfirm={() =>
            void api("/auth/logout-all", "POST")
              .catch(() => undefined)
              .finally(() => window.location.assign("/login"))
          }
        />
        <Button disabled={busy || name.trim().length < 2} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Panel>
  );
}

function LeaveSection() {
  const toast = useToast();
  const queries = useQueryClient();
  const mine = useQuery({
    queryKey: ["leave", "mine"],
    queryFn: () => api<MyLeave>("/leave/mine"),
  });
  const [from, setFrom] = useState(todayIso);
  const [to, setTo] = useState(todayIso);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function ask() {
    setBusy(true);
    setErrors({});
    try {
      await api("/leave", "POST", { fromDate: from, toDate: to, reason });
      setReason("");
      await queries.invalidateQueries({ queryKey: ["leave"] });
      toast("Leave requested");
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length) setErrors(error.fields);
      else toast(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  const waiting = queryState(mine);
  const days = mine.data?.approvedDaysThisYear;
  return (
    <Panel
      title="Leave"
      aside={
        days !== undefined && (
          <span className="text-grey-50">
            Approved this year <span className="font-mono text-ink">{days}</span> days
          </span>
        )
      }
    >
      <div className="grid grid-cols-[150px_150px_minmax(0,1fr)_auto] items-end gap-3 max-md:grid-cols-2">
        <Field label="From" error={errors.fromDate}>
          {(c) => (
            <Input
              {...c}
              type="date"
              className="font-mono"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          )}
        </Field>
        <Field label="To" error={errors.toDate}>
          {(c) => (
            <Input
              {...c}
              type="date"
              className="font-mono"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          )}
        </Field>
        <div className="max-md:col-span-2">
          <Field label="Reason" error={errors.reason}>
            {(c) => <Input {...c} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
        </div>
        <Button
          className="max-md:col-span-2"
          disabled={busy || reason.trim().length < 3 || to < from}
          onClick={() => void ask()}
        >
          Ask for leave
        </Button>
      </div>
      {waiting ??
        (mine.data!.requests.length === 0 ? (
          <p className="border-t border-grey-85 pt-3 text-grey-50">
            You have not asked for leave yet.
          </p>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>From</Th>
                <Th>To</Th>
                <Th className="text-right">Days</Th>
                <Th>Reason</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {mine.data!.requests.map((r) => (
                <Tr key={r.id}>
                  <Td mono>{showIso(r.fromDate)}</Td>
                  <Td mono>{showIso(r.toDate)}</Td>
                  <Td numeric>{r.days}</Td>
                  <Td className="max-w-56 truncate" title={r.reason}>
                    {r.reason}
                  </Td>
                  <Td>
                    <Badge>{r.status}</Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ))}
    </Panel>
  );
}

function Logins() {
  const logins = useQuery({
    queryKey: ["profile", "logins"],
    queryFn: () => api<Login[]>("/profile/logins"),
  });
  const waiting = queryState(logins);
  return (
    <Panel title="My login history" aside={<span className="text-grey-50">Last 10</span>}>
      {waiting ??
        (logins.data!.length === 0 ? (
          <p className="text-grey-50">No sign-ins recorded.</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Time</Th>
                <Th>Event</Th>
                <Th>IP</Th>
              </tr>
            </thead>
            <tbody>
              {logins.data!.map((l) => (
                <Tr key={l.id}>
                  <Td mono>{showDate(l.at)}</Td>
                  <Td mono>{clock(l.at)}</Td>
                  <Td>{EVENT[l.type]}</Td>
                  <Td mono>{l.ip ?? "-"}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ))}
    </Panel>
  );
}
