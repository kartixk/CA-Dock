"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Columns3, Folder, LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { entries, ProjectTable, type ProjectSort } from "@/components/projects/project-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/states";
import { Pagination } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, apiList, messageOf, params } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useDebounced } from "@/lib/query";
import { useMe } from "@/lib/me";
import {
  financialYears,
  options,
  PROJECT_STATUS,
  showDate,
  type Person,
  type Project,
  type ProjectStatus,
} from "@/lib/work";

const QUICK = {
  all: "All",
  mine: "Mine",
  week: "Due this week",
  overdue: "Overdue",
  waiting: "Waiting for client",
};

export function ProjectsList() {
  const { role } = useMe();
  const canEdit = role !== "STAFF";
  const router = useRouter();
  const search = useSearchParams();
  const toast = useToast();
  const queries = useQueryClient();

  // The quick filter lives in the address, so dashboard boxes can link to it.
  const quick = search.get("quick") ?? "all";
  const [view, setView] = useState<"table" | "grid" | "board">("grid");
  const [text, setText] = useState("");
  const [service, setService] = useState("all");
  const [fy, setFy] = useState("all");
  const [status, setStatus] = useState("all");
  const [assigneeId, setAssignee] = useState("all");
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");
  const [sort, setSort] = useState<ProjectSort>({ field: "dueDate", direction: "asc" });
  const [page, setPage] = useState(1);
  const q = useDebounced(text);

  const board = view === "board";
  const url = `/projects${params({
    q,
    quick,
    service,
    fy,
    status,
    assigneeId,
    dueFrom,
    dueTo,
    sort: `${sort.field}:${sort.direction}`,
    page: board ? 1 : page,
    pageSize: board ? 100 : 25,
  })}`;
  const list = useQuery({
    queryKey: ["projects", url],
    queryFn: () => apiList<Project>(url),
    placeholderData: keepPreviousData,
  });
  const people = useQuery({
    queryKey: ["people"],
    queryFn: () => api<Person[]>("/users/options"),
    enabled: canEdit,
  });
  const services = useQuery({
    queryKey: ["templates"],
    queryFn: () => api<{ key: string; name: string }[]>("/templates"),
  });

  const filter = (apply: () => void) => {
    apply();
    setPage(1);
  };

  const serviceOptions = services.data ?? [];
  const peopleOptions = people.data ?? [];
  const statusOptions = options(PROJECT_STATUS);

  const activeFilters: { key: string; label: string; value: string; clear: () => void }[] = [];
  if (service !== "all") {
    const label = serviceOptions.find((t) => t.key === service)?.name ?? service;
    activeFilters.push({
      key: "service",
      label: "Service",
      value: label,
      clear: () => filter(() => setService("all")),
    });
  }
  if (fy !== "all") {
    activeFilters.push({
      key: "fy",
      label: "FY",
      value: fy,
      clear: () => filter(() => setFy("all")),
    });
  }
  if (status !== "all") {
    const label = statusOptions.find((s) => s.value === status)?.label ?? status;
    activeFilters.push({
      key: "status",
      label: "Status",
      value: label,
      clear: () => filter(() => setStatus("all")),
    });
  }
  if (canEdit && assigneeId !== "all") {
    const label = peopleOptions.find((p) => p.id === assigneeId)?.name ?? "Selected";
    activeFilters.push({
      key: "assigneeId",
      label: "Assigned",
      value: label,
      clear: () => filter(() => setAssignee("all")),
    });
  }
  if (dueFrom) {
    activeFilters.push({
      key: "dueFrom",
      label: "Due from",
      value: showDate(dueFrom),
      clear: () => filter(() => setDueFrom("")),
    });
  }
  if (dueTo) {
    activeFilters.push({
      key: "dueTo",
      label: "Due to",
      value: showDate(dueTo),
      clear: () => filter(() => setDueTo("")),
    });
  }

  const clearAllFilters = () => {
    filter(() => {
      setService("all");
      setFy("all");
      setStatus("all");
      setAssignee("all");
      setDueFrom("");
      setDueTo("");
    });
  };

  async function move(id: string, to: ProjectStatus) {
    try {
      await api(`/projects/${id}/status`, "PATCH", { status: to });
      await queries.invalidateQueries();
    } catch (error) {
      toast(messageOf(error));
    }
  }

  const rows = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const tab = (active: boolean) =>
    cn("h-9 border-b-2 border-transparent", active ? "border-ink font-semibold" : "text-grey-50");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-3">
        <h1 className="sr-only">Projects</h1>
        <div className="flex gap-2">
          {canEdit && <Button onClick={() => router.push("/app/projects/new")}>New project</Button>}
        </div>
      </div>

      <nav
        className="flex gap-4 overflow-x-auto border-b border-grey-85"
        aria-label="Saved filters"
      >
        {Object.entries(QUICK).map(([key, label]) => (
          <Link
            key={key}
            href={`/app/projects?quick=${key}`}
            aria-current={quick === key ? "page" : undefined}
            onClick={() => setPage(1)}
            className={cn(tab(quick === key), "flex shrink-0 items-center whitespace-nowrap")}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="relative w-full max-w-64">
            <Search
              size={16}
              strokeWidth={1.5}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-grey-50"
            />
            <Input
              aria-label="Search projects"
              placeholder="Title, client, phone or PAN"
              className={cn("pl-8", text && "pr-8")}
              value={text}
              onChange={(e) => filter(() => setText(e.target.value))}
            />
            {text && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => filter(() => setText(""))}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-grey-50 hover:text-ink"
              >
                <X size={14} strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary" aria-label="Filter projects" className="shrink-0">
                  <SlidersHorizontal size={16} strokeWidth={1.5} />
                  <span>Filter</span>
                  {activeFilters.length > 0 && (
                    <span className="rounded bg-ink px-1.5 py-0.5 font-mono text-xs leading-none text-paper">
                      {activeFilters.length}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                onPointerDownOutside={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest('[role="listbox"]')) e.preventDefault();
                }}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-grey-85 pb-2">
                    <span className="text-sm font-semibold">Filters</span>
                    <button
                      type="button"
                      disabled={activeFilters.length === 0}
                      onClick={clearAllFilters}
                      className="text-xs text-grey-50 hover:text-ink hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40"
                    >
                      Reset all
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="filter-service" className="text-xs font-medium text-grey-50">
                        Service
                      </label>
                      <Select
                        id="filter-service"
                        aria-label="Service"
                        value={service}
                        onValueChange={(v) => filter(() => setService(v))}
                        options={[
                          { value: "all", label: "All services" },
                          ...serviceOptions.map((t) => ({ value: t.key, label: t.name })),
                        ]}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="filter-fy" className="text-xs font-medium text-grey-50">
                        Financial year
                      </label>
                      <Select
                        id="filter-fy"
                        aria-label="Financial year"
                        value={fy}
                        onValueChange={(v) => filter(() => setFy(v))}
                        options={[
                          { value: "all", label: "All FY" },
                          ...financialYears().map((y) => ({ value: y, label: y })),
                        ]}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="filter-status" className="text-xs font-medium text-grey-50">
                        Status
                      </label>
                      <Select
                        id="filter-status"
                        aria-label="Status"
                        value={status}
                        onValueChange={(v) => filter(() => setStatus(v))}
                        options={[{ value: "all", label: "Any status" }, ...statusOptions]}
                      />
                    </div>

                    {canEdit && (
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="filter-assignee"
                          className="text-xs font-medium text-grey-50"
                        >
                          Assigned to
                        </label>
                        <Select
                          id="filter-assignee"
                          aria-label="Assigned to"
                          value={assigneeId}
                          onValueChange={(v) => filter(() => setAssignee(v))}
                          options={[
                            { value: "all", label: "Anyone" },
                            ...peopleOptions.map((p) => ({ value: p.id, label: p.name })),
                          ]}
                        />
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <label htmlFor="filter-due-from" className="text-xs font-medium text-grey-50">
                        Due from
                      </label>
                      <Input
                        id="filter-due-from"
                        type="date"
                        className="font-mono text-sm"
                        value={dueFrom}
                        onChange={(e) => filter(() => setDueFrom(e.target.value))}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="filter-due-to" className="text-xs font-medium text-grey-50">
                        Due to
                      </label>
                      <Input
                        id="filter-due-to"
                        type="date"
                        className="font-mono text-sm"
                        value={dueTo}
                        onChange={(e) => filter(() => setDueTo(e.target.value))}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-grey-85 pt-3">
                    <span className="font-mono text-xs text-grey-50">
                      {total} {total === 1 ? "project" : "projects"}
                    </span>
                    <PopoverClose asChild>
                      <Button variant="primary" className="h-8 px-3 text-sm">
                        Done
                      </Button>
                    </PopoverClose>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            <div
              role="group"
              aria-label="View"
              className="flex h-9 overflow-hidden rounded border border-ink"
            >
              {(
                [
                  ["table", "Table view", List],
                  ["grid", "Grid view", LayoutGrid],
                  ["board", "Board view", Columns3],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                  className={cn(
                    "flex w-10 items-center justify-center border-ink first:border-r",
                    view === value ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-grey-95",
                  )}
                >
                  <Icon size={16} strokeWidth={1.5} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeFilters.map((f) => (
              <span
                key={f.key}
                className="inline-flex h-7 items-center gap-1.5 rounded border border-grey-85 bg-grey-95 px-2 text-xs"
              >
                <span className="text-grey-50">{f.label}:</span>
                <span className="font-medium text-ink">{f.value}</span>
                <button
                  type="button"
                  aria-label={`Remove ${f.label} filter`}
                  onClick={f.clear}
                  className="text-grey-50 hover:text-ink"
                >
                  <X size={12} strokeWidth={1.5} />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-1.5 text-xs text-grey-50 hover:text-ink hover:underline"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {queryState(list) ??
        (rows.length === 0 ? (
          <EmptyState
            message={quick === "all" && total === 0 ? "No projects to show." : "No projects match."}
          />
        ) : board ? (
          <Board projects={rows} total={total} onMove={canEdit ? move : undefined} />
        ) : view === "grid" ? (
          <>
            <Grid projects={rows} />
            <Pagination page={page} pageSize={25} total={total} onPage={setPage} />
          </>
        ) : (
          <>
            <ProjectTable
              grouped
              projects={rows}
              sort={sort}
              onSort={(field) =>
                filter(() =>
                  setSort({
                    field,
                    direction: sort.field === field && sort.direction === "asc" ? "desc" : "asc",
                  }),
                )
              }
            />
            <Pagination page={page} pageSize={25} total={total} onPage={setPage} />
          </>
        ))}
    </div>
  );
}

const due = (items: Project[]) =>
  items
    .map((p) => p.dueDate)
    .filter((d): d is string => Boolean(d))
    .sort()[0] ?? null;

/** One card per client and year. A client with several services shows them all in one card. */
function Grid({ projects }: { projects: Project[] }) {
  return (
    <ul className="grid grid-cols-4 gap-3 max-2xl:grid-cols-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
      {entries(projects, true).map(({ key, items }) => {
        const first = items[0]!;
        const many = items.length > 1;
        const done = items.reduce((n, p) => n + p.progress.done, 0);
        const total = items.reduce((n, p) => n + p.progress.total, 0);
        const late = items.filter((p) => p.overdueDays > 0).length;
        const next = due(items);
        return (
          <li key={key} className="min-w-0">
            <div className="flex h-full flex-col gap-2 rounded border border-grey-85 p-3 hover:border-ink">
              <div className="flex items-start justify-between gap-2">
                <p className="flex min-w-0 items-center gap-2 font-semibold">
                  {many && <Folder size={16} strokeWidth={1.5} className="shrink-0" />}
                  <Link
                    href={`/app/clients/${first.client.id}`}
                    className="truncate hover:underline"
                  >
                    {first.client.name}
                  </Link>
                </p>
                {!many && <Badge>{PROJECT_STATUS[first.status]}</Badge>}
              </div>
              <p className="text-xs text-grey-50">
                {many ? `${items.length} services` : first.service}
                <span className="font-mono"> · FY {first.fy}</span>
              </p>
              <Progress done={done} total={total} />
              {many && (
                <ul className="border-t border-grey-85">
                  {items.map((p) => (
                    <li key={p.id} className="border-b border-grey-85 last:border-b-0">
                      <Link
                        href={`/app/projects/${p.id}`}
                        className="flex items-center justify-between gap-2 py-1 hover:underline"
                      >
                        <span className="truncate">{p.service}</span>
                        <span className="shrink-0 font-mono text-xs text-grey-50">
                          {p.progress.done} / {p.progress.total}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-auto flex items-center justify-between gap-2 pt-1 font-mono text-xs">
                <span className={cn(late > 0 && "text-error")}>
                  {late > 0
                    ? `${late} overdue`
                    : many
                      ? "On track"
                      : first.status === "FILED"
                        ? "Filed"
                        : ""}
                </span>
                <span>{next ? showDate(next) : "No due date"}</span>
              </div>
              {!many && (
                <Link
                  href={`/app/projects/${first.id}`}
                  className="text-xs underline"
                  aria-label={`Open ${first.service}`}
                >
                  Open
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Board({
  projects,
  total,
  onMove,
}: {
  projects: Project[];
  total: number;
  onMove?: (id: string, status: ProjectStatus) => void;
}) {
  return (
    <>
      {total > projects.length && (
        <p className="text-xs text-grey-50">
          Showing the first {projects.length} of {total}. Filter to see the rest.
        </p>
      )}
      <div className="grid grid-cols-6 gap-2 max-xl:grid-cols-3 max-md:grid-cols-1">
        {options(PROJECT_STATUS).map(({ value, label }) => {
          const cards = projects.filter((p) => p.status === value);
          return (
            <section
              key={value}
              aria-label={label}
              data-status={value}
              className="flex min-h-48 min-w-0 flex-col rounded border border-grey-85"
              onDragOver={(e) => onMove && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                for (const id of e.dataTransfer.getData("text/plain").split(",")) {
                  if (id && !cards.some((p) => p.id === id)) onMove?.(id, value as ProjectStatus);
                }
              }}
            >
              <h2 className="flex items-center justify-between border-b border-grey-85 bg-grey-95 px-2 py-2 text-label font-semibold tracking-wider text-grey-50 uppercase">
                {label} <span className="font-mono text-ink">{cards.length}</span>
              </h2>
              <div className="flex flex-col gap-2 p-2">
                {cards.length === 0 && <p className="px-1 py-2 text-xs text-grey-50">Empty</p>}
                {entries(cards, true).map(({ key, items }) => {
                  const p = items[0]!;
                  if (items.length === 1) {
                    return (
                      <Link
                        key={key}
                        href={`/app/projects/${p.id}`}
                        draggable={Boolean(onMove)}
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                        className="flex flex-col gap-1 rounded border border-grey-85 p-2 hover:border-ink"
                      >
                        <p className="truncate font-semibold">{p.service}</p>
                        <p className="truncate text-xs text-grey-50">{p.client.name}</p>
                        <Progress done={p.progress.done} total={p.progress.total} />
                        <p className={cn("font-mono text-xs", p.overdueDays > 0 && "text-error")}>
                          {p.dueDate ? showDate(p.dueDate) : "No due date"}
                          {p.overdueDays > 0 && ` (${p.overdueDays} d late)`}
                        </p>
                      </Link>
                    );
                  }
                  const next = due(items);
                  return (
                    <div
                      key={key}
                      draggable={Boolean(onMove)}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", items.map((i) => i.id).join(","))
                      }
                      className="flex flex-col gap-1 rounded border border-grey-85 p-2 hover:border-ink"
                    >
                      <p className="flex min-w-0 items-center gap-1.5 font-semibold">
                        <Folder size={14} strokeWidth={1.5} className="shrink-0" />
                        <Link
                          href={`/app/clients/${p.client.id}`}
                          className="truncate hover:underline"
                        >
                          {p.client.name}
                        </Link>
                      </p>
                      <p className="text-xs text-grey-50">
                        {items.length} services <span className="font-mono">· FY {p.fy}</span>
                      </p>
                      <ul className="border-t border-grey-85">
                        {items.map((i) => (
                          <li key={i.id}>
                            <Link
                              href={`/app/projects/${i.id}`}
                              className="block truncate py-0.5 text-xs hover:underline"
                            >
                              {i.service}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <p className="font-mono text-xs">{next ? showDate(next) : "No due date"}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
