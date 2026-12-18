import { ChevronDown, ChevronRight, Folder } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { SortHeader, Table, Td, Th, Tr } from "@/components/ui/table";
import { formatINR } from "@/lib/format";
import { useMe } from "@/lib/me";
import { PROJECT_STATUS, showDate, type Project } from "@/lib/work";

export type Entry = { key: string; items: Project[] };

/** Groups one client's projects of one year, in the order they first appear. */
export function entries(projects: Project[], grouped?: boolean): Entry[] {
  if (!grouped) return projects.map((p) => ({ key: p.id, items: [p] }));
  const map = new Map<string, Entry>();
  for (const p of projects) {
    const key = `${p.client.id}|${p.fy}`;
    const found = map.get(key);
    if (found) found.items.push(p);
    else map.set(key, { key, items: [p] });
  }
  return [...map.values()];
}

export type ProjectSort = { field: string; direction: "asc" | "desc" };

/** Used by the projects list, client detail and My work. Sortable when `onSort` is given. */
export function ProjectTable({
  projects,
  hideClient,
  grouped,
  sort,
  onSort,
}: {
  projects: Project[];
  hideClient?: boolean;
  /** Several projects of one client and year show as one folder row that opens. */
  grouped?: boolean;
  sort?: ProjectSort;
  onSort?: (field: string) => void;
}) {
  // Only the firm admin gets fees from the server, so only the admin has this column.
  const showFee = useMe().role === "ADMIN";
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const header = (field: string, label: string) =>
    onSort ? (
      <SortHeader
        label={label}
        direction={sort?.field === field ? sort.direction : undefined}
        onSort={() => onSort(field)}
      />
    ) : (
      <Th>{label}</Th>
    );

  return (
    <Table>
      <thead>
        <tr>
          {!hideClient && header("client", "Client")}
          {header("service", "Service")}
          {header("fy", "FY")}
          {header("status", "Status")}
          <Th>Progress</Th>
          {header("dueDate", "Due date")}
          <Th>Assigned</Th>
          {showFee && <Th className="text-right">Fee</Th>}
        </tr>
      </thead>
      <tbody>
        {entries(projects, grouped).map((e) => {
          const first = e.items[0]!;
          if (e.items.length === 1)
            return <ProjectRow key={e.key} p={first} hideClient={hideClient} showFee={showFee} />;
          const isOpen = open.has(e.key);
          const done = e.items.reduce((n, p) => n + p.progress.done, 0);
          const total = e.items.reduce((n, p) => n + p.progress.total, 0);
          const dates = e.items.flatMap((p) => (p.dueDate ? [p.dueDate] : [])).sort();
          const late = e.items.filter((p) => p.overdueDays > 0).length;
          return (
            <FolderRows key={e.key}>
              <Tr className="bg-grey-95">
                <Td colSpan={hideClient ? 1 : 2}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggle(e.key)}
                    className="flex items-center gap-2 font-semibold whitespace-nowrap"
                  >
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    <Folder size={16} />
                    {hideClient ? (
                      `FY ${first.fy}`
                    ) : (
                      <Link href={`/app/clients/${first.client.id}`} className="hover:underline">
                        {first.client.name}
                      </Link>
                    )}
                    <span className="font-normal text-grey-50">{e.items.length} services</span>
                  </button>
                </Td>
                <Td mono className="whitespace-nowrap">
                  {first.fy}
                </Td>
                <Td>
                  <span className="text-grey-50">
                    {e.items.filter((p) => p.status === "FILED" || p.status === "CLOSED").length} of{" "}
                    {e.items.length} filed
                  </span>
                </Td>
                <Td>
                  <Progress done={done} total={total} />
                </Td>
                <Td mono className="whitespace-nowrap">
                  {dates[0] ? showDate(dates[0]) : "-"}
                  {late > 0 && (
                    <span className="ml-2 text-xs font-semibold text-error">{late} OVERDUE</span>
                  )}
                </Td>
                <Td>-</Td>
                {showFee && (
                  <Td numeric>
                    {e.items.some((p) => p.fee != null)
                      ? formatINR(e.items.reduce((n, p) => n + (p.fee ?? 0), 0))
                      : "-"}
                  </Td>
                )}
              </Tr>
              {isOpen &&
                e.items.map((p) => (
                  <ProjectRow key={p.id} p={p} hideClient={hideClient} showFee={showFee} nested />
                ))}
            </FolderRows>
          );
        })}
      </tbody>
    </Table>
  );
}

function FolderRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function ProjectRow({
  p,
  hideClient,
  showFee,
  nested,
}: {
  p: Project;
  hideClient?: boolean;
  showFee?: boolean;
  nested?: boolean;
}) {
  return (
    <Tr>
      {!hideClient && (
        <Td aria-hidden={nested || undefined}>
          {nested ? (
            ""
          ) : (
            <Link href={`/app/clients/${p.client.id}`} className="hover:underline">
              {p.client.name}
            </Link>
          )}
        </Td>
      )}
      <Td>
        <Link href={`/app/projects/${p.id}`} className="font-semibold hover:underline">
          {p.service}
        </Link>
      </Td>
      <Td mono className="whitespace-nowrap">
        {p.fy}
      </Td>
      <Td>
        <Badge>{PROJECT_STATUS[p.status]}</Badge>
      </Td>
      <Td>
        <Progress done={p.progress.done} total={p.progress.total} />
      </Td>
      <Td mono className="whitespace-nowrap">
        {showDate(p.dueDate)}
        {p.overdueDays > 0 && (
          <span className="ml-2 text-xs font-semibold text-error">
            OVERDUE {p.overdueDays} {p.overdueDays === 1 ? "day" : "days"}
          </span>
        )}
      </Td>
      <Td>
        {[...p.staff, ...(p.manager ? [p.manager] : [])].map((u) => u.name).join(", ") || "-"}
      </Td>
      {showFee && <Td numeric>{p.fee != null ? formatINR(p.fee) : "-"}</Td>}
    </Tr>
  );
}
