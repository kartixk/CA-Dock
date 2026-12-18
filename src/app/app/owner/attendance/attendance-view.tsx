"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { api, params } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  addDaysIso,
  clock,
  downloadUrl,
  hhmm,
  monthRange,
  showIso,
  STATUS_LABEL,
  STATUS_LETTER,
  todayIso,
  weekRange,
  type AttendanceData,
  type Leave,
} from "@/lib/owner";
import { LeaveModal } from "./leave-modal";

type Period = "day" | "week" | "month";
const PERIODS: Period[] = ["day", "week", "month"];
const ALL = "all";

const rangeOf = (period: Period, at: string): [string, string] =>
  period === "day" ? [at, at] : period === "week" ? weekRange(at) : monthRange(at);
const step = (period: Period, at: string, dir: 1 | -1) => {
  if (period === "day") return addDaysIso(at, dir);
  if (period === "week") return addDaysIso(at, 7 * dir);
  const [first] = monthRange(at);
  return dir === 1 ? addDaysIso(monthRange(at)[1], 1) : monthRange(addDaysIso(first, -1))[0];
};
const title = (period: Period, from: string, to: string) =>
  period === "day"
    ? showIso(from)
    : period === "week"
      ? `${showIso(from)} to ${showIso(to)}`
      : new Date(`${from}T00:00:00Z`).toLocaleDateString("en-GB", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        });

/** S30. Who logged in when and how long they worked. */
export function AttendanceView() {
  const [period, setPeriod] = useState<Period>("day");
  const [at, setAt] = useState(todayIso);
  const [person, setPerson] = useState(ALL);
  const [leaveOpen, setLeaveOpen] = useState(useSearchParams().get("leave") === "1");
  const [events, setEvents] = useState<{ userId: string; name: string; date: string } | null>(null);
  const [from, to] = rangeOf(period, at);
  const query = { from, to, userId: person === ALL ? undefined : person };
  const url = `/attendance${params(query)}`;

  const data = useQuery({
    queryKey: ["attendance", url],
    queryFn: () => api<AttendanceData>(url),
    placeholderData: keepPreviousData,
  });
  const people = useQuery({
    queryKey: ["attendance", "people"],
    queryFn: () => api<{ id: string; name: string }[]>("/users/options"),
  });
  const pending = useQuery({
    queryKey: ["leave", "pending"],
    queryFn: () => api<Leave[]>("/leave?status=PENDING"),
  });
  const waiting = queryState(data);
  const today = todayIso();

  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">Attendance</h1>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Period" className="flex">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={cn(
                "h-9 border border-ink px-3 first:rounded-l last:rounded-r not-first:-ml-px",
                period === p ? "bg-ink text-paper" : "bg-paper hover:bg-grey-95",
              )}
            >
              {p === "day" ? "Day" : p === "week" ? "Week" : "Month"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            aria-label="Previous"
            className="px-2"
            onClick={() => setAt(step(period, at, -1))}
          >
            <ChevronLeft size={16} strokeWidth={1.5} />
          </Button>
          <span className="min-w-44 text-center font-mono">{title(period, from, to)}</span>
          <Button
            variant="secondary"
            aria-label="Next"
            className="px-2"
            onClick={() => setAt(step(period, at, 1))}
          >
            <ChevronRight size={16} strokeWidth={1.5} />
          </Button>
          <Button variant="ghost" onClick={() => setAt(today)} disabled={at === today}>
            Today
          </Button>
        </div>
        <Select
          aria-label="Person"
          className="w-48"
          value={person}
          onValueChange={setPerson}
          options={[
            { value: ALL, label: "Everyone" },
            ...(people.data ?? []).map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <span className="ml-auto flex items-center gap-2">
          <Button variant="secondary" onClick={() => setLeaveOpen(true)}>
            Approve leave requests{pending.data?.length ? ` (${pending.data.length})` : ""}
          </Button>
          <a
            className={buttonVariants({ variant: "secondary" })}
            href={downloadUrl(`/attendance/export${params(query)}`)}
          >
            <Download size={16} strokeWidth={1.5} /> Export CSV
          </a>
        </span>
      </div>

      {waiting ??
        (data.data!.rows.length === 0 ? (
          <EmptyState message="No people to show." />
        ) : period === "day" ? (
          <DayTable
            data={data.data!}
            onOpen={(u, name) => setEvents({ userId: u, name, date: from })}
          />
        ) : (
          <Grid
            data={data.data!}
            onOpen={(u, name, date) => setEvents({ userId: u, name, date })}
          />
        ))}
      {data.data && (
        <p className="text-xs text-grey-50">
          Working hours {data.data.hours.start} to {data.data.hours.end}, late after{" "}
          {data.data.hours.lateAfter}. Worked time leaves out gaps of more than{" "}
          {data.data.hours.idleMinutes} minutes with no activity. Half day from{" "}
          {hhmm(data.data.hours.halfDayMinutes)}, full day from{" "}
          {hhmm(data.data.hours.halfDayMinutes * 2)}. Change these in Settings.
        </p>
      )}

      <LeaveModal open={leaveOpen} onOpenChange={setLeaveOpen} />
      <EventsModal target={events} onClose={() => setEvents(null)} />
    </div>
  );
}

function DayTable({
  data,
  onOpen,
}: {
  data: AttendanceData;
  onOpen: (userId: string, name: string) => void;
}) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Name</Th>
          <Th>First login</Th>
          <Th>Last logout</Th>
          <Th className="text-right">Worked</Th>
          <Th className="text-right">Idle</Th>
          <Th>Status</Th>
          <Th>Late</Th>
        </tr>
      </thead>
      <tbody>
        {data.rows.map(({ user, cells }) => {
          const c = cells[0]!;
          return (
            <Tr key={user.id} className="cursor-pointer" onClick={() => onOpen(user.id, user.name)}>
              <Td>
                <button
                  type="button"
                  className="underline"
                  onClick={() => onOpen(user.id, user.name)}
                >
                  {user.name}
                </button>
              </Td>
              <Td mono>{clock(c.firstLogin)}</Td>
              <Td mono>{clock(c.lastLogout)}</Td>
              <Td numeric>{hhmm(c.workedMinutes)}</Td>
              <Td numeric>{hhmm(c.idleMinutes)}</Td>
              <Td>{c.status ? STATUS_LABEL[c.status] : c.weekend ? "Weekend" : "-"}</Td>
              <Td>{c.late && <Badge>Late</Badge>}</Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}

/** Staff down the side, dates across. Letter and hours in each cell; weekends shaded. */
function Grid({
  data,
  onOpen,
}: {
  data: AttendanceData;
  onOpen: (userId: string, name: string, date: string) => void;
}) {
  const dates = data.rows[0]!.cells;
  return (
    <div className="overflow-auto border border-grey-85">
      <table className="border-collapse text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 h-9 min-w-36 border-r border-b border-grey-85 bg-grey-95 px-3 text-left text-sm">
              Name
            </th>
            {dates.map((c) => (
              <th
                key={c.date}
                className={cn(
                  "h-9 min-w-12 border-b border-grey-85 px-1 font-mono font-normal",
                  c.weekend ? "bg-grey-85" : "bg-grey-95",
                )}
              >
                {c.date.slice(8)}
                <span className="block text-[10px] text-grey-50">
                  {new Date(`${c.date}T00:00:00Z`).toLocaleDateString("en-GB", {
                    weekday: "short",
                    timeZone: "UTC",
                  })}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map(({ user, cells }) => (
            <tr key={user.id}>
              <th className="sticky left-0 z-10 h-10 border-r border-b border-grey-85 bg-paper px-3 text-left text-sm font-normal whitespace-nowrap">
                {user.name}
              </th>
              {cells.map((c) => (
                <td
                  key={c.date}
                  className={cn(
                    "h-10 border-b border-l border-grey-85 p-0 text-center",
                    c.weekend && "bg-grey-95",
                  )}
                >
                  <button
                    type="button"
                    aria-label={`${user.name}, ${showIso(c.date)}, ${c.status ? STATUS_LABEL[c.status] : "no status"}`}
                    onClick={() => onOpen(user.id, user.name, c.date)}
                    className="flex h-10 w-full flex-col items-center justify-center font-mono hover:bg-grey-85"
                  >
                    <span className={cn("font-semibold", c.late && "underline")}>
                      {c.status ? STATUS_LETTER[c.status] : ""}
                    </span>
                    <span className="text-[10px] text-grey-50">
                      {c.workedMinutes > 0 ? hhmm(c.workedMinutes) : ""}
                    </span>
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-grey-85 px-3 py-2 text-grey-50">
        P present, H half day, A absent, L leave. An underlined letter means a late first login.
      </p>
    </div>
  );
}

type EventsData = {
  user: { name: string };
  events: {
    id: string;
    type: "LOGIN" | "LOGOUT" | "IDLE_TIMEOUT";
    at: string;
    ip: string | null;
    userAgent: string | null;
  }[];
};
const EVENT = { LOGIN: "Logged in", LOGOUT: "Logged out", IDLE_TIMEOUT: "Logged out (idle)" };
const device = (ua: string | null) => {
  if (!ua) return "-";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return `${browser}${os ? ` on ${os}` : ""}`;
};

function EventsModal({
  target,
  onClose,
}: {
  target: { userId: string; name: string; date: string } | null;
  onClose: () => void;
}) {
  const events = useQuery({
    queryKey: ["attendance", "events", target?.userId, target?.date],
    queryFn: () =>
      api<EventsData>(
        `/attendance/events${params({ userId: target!.userId, date: target!.date })}`,
      ),
    enabled: Boolean(target),
  });
  const waiting = queryState(events);
  return (
    <Modal
      trigger={<span />}
      open={Boolean(target)}
      onOpenChange={(o) => !o && onClose()}
      title={target ? `${target.name}, ${showIso(target.date)}` : ""}
    >
      {waiting ??
        (events.data!.events.length === 0 ? (
          <EmptyState message="No login or logout on this day." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Time</Th>
                <Th>Event</Th>
                <Th>IP</Th>
                <Th>Device</Th>
              </tr>
            </thead>
            <tbody>
              {events.data!.events.map((e) => (
                <Tr key={e.id}>
                  <Td mono>{clock(e.at)}</Td>
                  <Td>{EVENT[e.type]}</Td>
                  <Td mono>{e.ip ?? "-"}</Td>
                  <Td>{device(e.userAgent)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ))}
    </Modal>
  );
}
