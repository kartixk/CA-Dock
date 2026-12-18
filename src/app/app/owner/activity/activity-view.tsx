"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Fragment, useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, Table, Td, Th, Tr } from "@/components/ui/table";
import { apiList, params } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  actionLabel,
  addDaysIso,
  clock,
  detailOf,
  downloadUrl,
  showIso,
  todayIso,
  type ActivityData,
} from "@/lib/owner";

const ALL = "all";
const PAGE_SIZE = 50;

/** S32. Who did what, with a summary per person for the same filter. */
export function ActivityView() {
  const [from, setFrom] = useState(() => addDaysIso(todayIso(), -6));
  const [to, setTo] = useState(todayIso);
  const [userId, setUserId] = useState(ALL);
  const [clientId, setClientId] = useState(ALL);
  const [action, setAction] = useState(ALL);
  const [perDay, setPerDay] = useState(false);
  const [page, setPage] = useState(1);
  const valid = from <= to;
  const filter = {
    from,
    to,
    userId: userId === ALL ? undefined : userId,
    clientId: clientId === ALL ? undefined : clientId,
    action: action === ALL ? undefined : action,
  };
  const url = `/activity${params({ ...filter, page, pageSize: PAGE_SIZE })}`;
  const list = useQuery({
    queryKey: ["activity", url],
    queryFn: () =>
      apiList<unknown>(url).then((r) => ({
        ...(r as unknown as { data: ActivityData }),
        meta: r.meta,
      })),
    enabled: valid,
    placeholderData: keepPreviousData,
  });
  const clients = useQuery({
    queryKey: ["activity", "clients"],
    queryFn: () => apiList<{ id: string; name: string }>("/clients?pageSize=100&sort=name:asc"),
  });
  const change = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const data = list.data?.data;
  const total = list.data?.meta.total ?? 0;
  const waiting = valid ? queryState(list) : null;

  // Rows grouped by date when "Per day" is on (they arrive newest first).
  const groups = new Map<string, NonNullable<typeof data>["rows"]>();
  for (const r of data?.rows ?? []) {
    const day = perDay ? r.at.slice(0, 10) : "";
    const key = perDay
      ? new Date(new Date(r.at).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10)
      : day;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">Activity</h1>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          From
          <Input
            type="date"
            className="w-40 font-mono"
            value={from}
            onChange={(e) => change(() => setFrom(e.target.value))}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          To
          <Input
            type="date"
            className="w-40 font-mono"
            value={to}
            onChange={(e) => change(() => setTo(e.target.value))}
          />
        </label>
        <Select
          aria-label="Person"
          className="w-44"
          value={userId}
          onValueChange={(v) => change(() => setUserId(v))}
          options={[
            { value: ALL, label: "Everyone" },
            ...(data?.people ?? []).map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <Select
          aria-label="Action"
          className="w-44"
          value={action}
          onValueChange={(v) => change(() => setAction(v))}
          options={[
            { value: ALL, label: "All actions" },
            ...(data?.actions ?? []).map((a) => ({ value: a, label: actionLabel(a) })),
          ]}
        />
        <Select
          aria-label="Client"
          className="w-48"
          value={clientId}
          onValueChange={(v) => change(() => setClientId(v))}
          options={[
            { value: ALL, label: "All clients" },
            ...(clients.data?.data ?? []).map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
        <Button
          variant={perDay ? "primary" : "secondary"}
          aria-pressed={perDay}
          onClick={() => setPerDay(!perDay)}
        >
          Per day
        </Button>
        <a
          className={cn(
            buttonVariants({ variant: "secondary" }),
            "ml-auto",
            !valid && "pointer-events-none opacity-50",
          )}
          href={downloadUrl(`/activity/export${params(filter)}`)}
        >
          <Download size={16} strokeWidth={1.5} /> Export CSV
        </a>
      </div>
      {!valid && <p className="text-error">The start date is after the end date.</p>}

      {waiting ??
        (data && (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Person</Th>
                  <Th className="text-right">Nodes completed</Th>
                  <Th className="text-right">Documents reviewed</Th>
                  <Th className="text-right">Tasks done</Th>
                </tr>
              </thead>
              <tbody>
                {data.summary.map((s) => (
                  <Tr key={s.user.id}>
                    <Td>{s.user.name}</Td>
                    <Td numeric>{s.nodes}</Td>
                    <Td numeric>{s.documents}</Td>
                    <Td numeric>{s.tasks}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>

            {data.rows.length === 0 ? (
              <EmptyState message="No activity for these filters." />
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      <Th>Time</Th>
                      <Th>Person</Th>
                      <Th>Action</Th>
                      <Th>Client</Th>
                      <Th>Project</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...groups].map(([day, rows]) => (
                      <Fragment key={day || "all"}>
                        {perDay && (
                          <tr className="bg-grey-95">
                            <td colSpan={5} className="h-8 px-3 font-mono font-semibold">
                              {showIso(day)}{" "}
                              <span className="font-normal text-grey-50">({rows.length})</span>
                            </td>
                          </tr>
                        )}
                        {rows.map((r) => (
                          <Tr key={r.id}>
                            <Td mono className="whitespace-nowrap">
                              {perDay
                                ? clock(r.at)
                                : `${showIso(new Date(new Date(r.at).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10))} ${clock(r.at)}`}
                            </Td>
                            <Td>{r.userName}</Td>
                            <Td>
                              {actionLabel(r.action)}
                              {detailOf(r) && <span className="text-grey-50"> {detailOf(r)}</span>}
                            </Td>
                            <Td>{r.clientName ?? "-"}</Td>
                            <Td>{r.projectName ?? "-"}</Td>
                          </Tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </Table>
                <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
              </>
            )}
          </>
        ))}
    </div>
  );
}
