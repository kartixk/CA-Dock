"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { PROJECT_STATUS, showDate, type ProjectStatus } from "@/lib/work";

type Item = {
  id: string;
  title: string;
  client: { id: string; name: string };
  dueDate: string;
  status: ProjectStatus;
  overdueDays: number;
};
type Data = {
  month: string;
  today: string;
  projects: Item[];
  overdue: Item[];
  statutory: { date: string; label: string }[];
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");
const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

/** S21: a plain month grid on the left, the list for the chosen day (or month) on the right. */
export function DeadlinesView() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["deadlines", month],
    queryFn: () => api<Data>(`/deadlines?month=${month}`),
    placeholderData: keepPreviousData,
  });
  const go = (by: number) => {
    setMonth(shift(month, by));
    setPicked(null);
  };

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-end gap-3">
        <h1 className="sr-only">Deadlines</h1>
        <div className="flex items-center gap-2">
          <Button variant="secondary" aria-label="Previous month" onClick={() => go(-1)}>
            <ChevronLeft size={16} strokeWidth={1.5} />
          </Button>
          <span className="w-36 text-center font-semibold">{monthName(month)}</span>
          <Button variant="secondary" aria-label="Next month" onClick={() => go(1)}>
            <ChevronRight size={16} strokeWidth={1.5} />
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setMonth(new Date().toISOString().slice(0, 7));
              setPicked(null);
            }}
          >
            Today
          </Button>
        </div>
      </div>
      {queryState(query) ?? (
        <Body data={query.data!} month={month} picked={picked} onPick={setPicked} />
      )}
    </div>
  );
}

function Body({
  data,
  month,
  picked,
  onPick,
}: {
  data: Data;
  month: string;
  picked: string | null;
  onPick: (date: string | null) => void;
}) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const weeks = Math.ceil((lead + days) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const day = i - lead + 1;
    return day >= 1 && day <= days ? `${month}-${pad(day)}` : null;
  });
  const projectsOn = (date: string) => data.projects.filter((p) => p.dueDate === date);
  const statutoryOn = (date: string) => data.statutory.filter((s) => s.date === date);
  const pickedProjects = picked ? projectsOn(picked) : [];
  const pickedStatutory = picked ? statutoryOn(picked) : [];

  return (
    <>
      {data.overdue.length > 0 && (
        <details className="border border-error px-3 py-2">
          <summary className="cursor-pointer font-semibold text-error">
            {data.overdue.length} overdue
          </summary>
          <ul className="mt-1">
            {data.overdue.map((p) => (
              <Row key={p.id} p={p} late />
            ))}
          </ul>
        </details>
      )}

      <div
        className="grid min-h-[560px] flex-1 grid-cols-7 border-t border-l border-ink"
        style={{ gridTemplateRows: `auto repeat(${weeks}, minmax(104px, 1fr))` }}
        role="grid"
        aria-label={monthName(month)}
      >
        {DAYS.map((d) => (
          <div
            key={d}
            className="border-r border-b border-ink bg-grey-95 px-2 py-1.5 text-label font-semibold tracking-wider text-grey-50 uppercase"
          >
            {d}
          </div>
        ))}
        {cells.map((date, i) => {
          if (!date)
            return <div key={`x${i}`} className="border-r border-b border-ink bg-grey-95/60" />;
          const projects = projectsOn(date);
          const statutory = statutoryOn(date);
          const items = statutory.length + projects.length;
          const shown = [
            ...statutory.map((s) => ({ key: s.label, text: s.label, kind: "law" as const })),
            ...projects.map((p) => ({ key: p.id, text: p.client.name, kind: "due" as const })),
          ];
          const weekend = i % 7 >= 5;
          return (
            <button
              key={date}
              type="button"
              onClick={() => onPick(items ? date : null)}
              aria-label={`${showDate(date)}, ${items} item${items === 1 ? "" : "s"}`}
              className={cn(
                "flex min-w-0 flex-col items-stretch gap-1 border-r border-b border-ink p-1.5 text-left",
                weekend && "bg-grey-95/60",
                items ? "cursor-pointer hover:bg-grey-95" : "cursor-default",
              )}
            >
              <span
                className={cn(
                  "w-fit font-mono text-xs",
                  date === data.today ? "rounded bg-ink px-1.5 py-0.5 text-paper" : "text-grey-50",
                )}
              >
                {Number(date.slice(8))}
              </span>
              {shown.slice(0, 3).map((x) => (
                <span
                  key={x.key}
                  className={cn(
                    "truncate rounded px-1.5 py-0.5 text-xs",
                    x.kind === "due" ? "bg-ink text-paper" : "border border-grey-50 text-ink",
                  )}
                >
                  {x.text}
                </span>
              ))}
              {shown.length > 3 && (
                <span className="px-1 text-xs text-grey-50">+{shown.length - 3} more</span>
              )}
            </button>
          );
        })}
      </div>

      <Modal
        trigger={<span />}
        title={picked ? showDate(picked) : ""}
        open={Boolean(picked) && pickedProjects.length + pickedStatutory.length > 0}
        onOpenChange={(open) => !open && onPick(null)}
      >
        {pickedStatutory.length > 0 && (
          <section>
            <h3 className="mb-1 font-semibold">Statutory</h3>
            <ul>
              {pickedStatutory.map((s) => (
                <li key={s.label} className="border-b border-grey-85 py-1.5">
                  {s.label}
                </li>
              ))}
            </ul>
          </section>
        )}
        {pickedProjects.length > 0 && (
          <section>
            <h3 className="mb-1 font-semibold">Projects due</h3>
            <ul>
              {pickedProjects.map((p) => (
                <Row key={p.id} p={p} />
              ))}
            </ul>
          </section>
        )}
      </Modal>
    </>
  );
}

function Row({ p, late }: { p: Item; late?: boolean }) {
  return (
    <li className="border-b border-grey-85 py-1.5">
      <Link href={`/app/projects/${p.id}`} className="font-semibold hover:underline">
        {p.title}
      </Link>
      <p className="text-xs text-grey-50">
        {p.client.name} · {PROJECT_STATUS[p.status]}
        {late && (
          <span className="font-mono text-error">
            {" "}
            · {showDate(p.dueDate)}, {p.overdueDays} d late
          </span>
        )}
      </p>
    </li>
  );
}
