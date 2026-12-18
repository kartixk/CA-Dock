"use client";

import { useQuery } from "@tanstack/react-query";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { fileSize } from "@/lib/work";

type HealthData = {
  database: { ok: boolean; ms: number | null };
  errors: number;
  emailFailures: number;
  recent: {
    id: string;
    kind: "ERROR" | "EMAIL_FAILED";
    summary: string;
    detail: string | null;
    requestId: string | null;
    at: string;
  }[];
  storageBytes: number;
  files: number;
  firmsActive: number;
  firmsSuspended: number;
  users: number;
};

const KIND = { ERROR: "Server error", EMAIL_FAILED: "Email not sent" };
const stamp = (value: string) => {
  const at = new Date(value);
  return `${formatDate(at)} ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};

/** S40 Health: errors and failed mail in the last 24 hours, storage totals. Counts only. */
export function Health() {
  const health = useQuery({
    queryKey: ["platform", "health"],
    queryFn: () => api<HealthData>("/platform/health"),
    refetchInterval: 60_000,
  });
  if (queryState(health)) return queryState(health);
  const h = health.data!;

  const figures: [string, string, boolean?][] = [
    ["Errors, last 24 hours", String(h.errors), h.errors > 0],
    ["Emails not sent, last 24 hours", String(h.emailFailures), h.emailFailures > 0],
    [
      "Database",
      h.database.ok ? `Reachable, ${h.database.ms} ms` : "Not reachable",
      !h.database.ok,
    ],
    ["Storage used", h.storageBytes ? fileSize(h.storageBytes) : "0 KB"],
    ["Files", String(h.files)],
    ["Active firms", String(h.firmsActive)],
    ["Suspended firms", String(h.firmsSuspended)],
    ["Active users", String(h.users)],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-grey-50">
          Totals only. Client documents and salary data are never shown here.
        </p>
        <Button
          variant="secondary"
          disabled={health.isFetching}
          onClick={() => void health.refetch()}
        >
          Refresh
        </Button>
      </div>

      <dl className="grid grid-cols-1 border-t border-l border-grey-85 sm:grid-cols-2 lg:grid-cols-4">
        {figures.map(([label, value, bad]) => (
          <div key={label} className="border-r border-b border-grey-85 p-3">
            <dt className="text-sm text-grey-50">{label}</dt>
            <dd className="mt-1 flex items-center gap-2 font-mono text-lg tabular-nums">
              {value}
              {bad && <Badge>Check</Badge>}
            </dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-2">
        <h2 className="text-md font-semibold">Last 24 hours</h2>
        {h.recent.length === 0 ? (
          <EmptyState message="No errors and no failed emails in the last 24 hours." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Time</Th>
                <Th>Type</Th>
                <Th>What</Th>
                <Th>Detail</Th>
                <Th>Request</Th>
              </tr>
            </thead>
            <tbody>
              {h.recent.map((e) => (
                <Tr key={e.id}>
                  <Td mono>{stamp(e.at)}</Td>
                  <Td>{KIND[e.kind]}</Td>
                  <Td mono className="text-sm">
                    {e.summary}
                  </Td>
                  <Td className="max-w-96 text-sm">{e.detail ?? "-"}</Td>
                  <Td mono className="text-xs">
                    {e.requestId ?? "-"}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
    </div>
  );
}
