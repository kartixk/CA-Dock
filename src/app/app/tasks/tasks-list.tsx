"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Columns3, List, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, SortHeader, Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, apiList, messageOf, params } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useMe } from "@/lib/me";
import { useDebounced } from "@/lib/query";
import { PRIORITY, type TaskRow } from "@/lib/tasks";
import { options, showDate, TASK_STATUS, type Person, type TaskStatus } from "@/lib/work";

const ALL = "all";
const late = (t: TaskRow) =>
  t.status !== "DONE" && t.dueDate !== null && t.dueDate < new Date().toISOString().slice(0, 10);

/** S20. Managers and admins see the whole firm; staff see what is assigned to them. */
export function TasksList() {
  const me = useMe();
  const router = useRouter();
  const search = useSearchParams();
  const toast = useToast();
  const queries = useQueryClient();
  const manager = me.role !== "STAFF";

  const [view, setView] = useState<"table" | "board">("table");
  const [text, setText] = useState("");
  const [assignee, setAssignee] = useState(ALL);
  const [priority, setPriority] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [due, setDue] = useState(ALL);
  const [sort, setSort] = useState({ field: "dueDate", direction: "asc" as "asc" | "desc" });
  const [page, setPage] = useState(1);
  const q = useDebounced(text);
  const board = view === "board";

  const people = useQuery({
    queryKey: ["people"],
    queryFn: () => api<Person[]>("/users/options"),
    enabled: manager,
  });
  const url = `/tasks${params({
    q,
    due: due === ALL ? undefined : due,
    assignee: assignee === ALL ? undefined : assignee,
    priority: priority === ALL ? undefined : priority,
    status: !board && status !== ALL ? status : undefined,
    page: board ? 1 : page,
    pageSize: board ? 100 : 25,
    sort: `${sort.field}:${sort.direction}`,
  })}`;
  const list = useQuery({
    queryKey: ["tasks", url],
    queryFn: () => apiList<TaskRow>(url),
    placeholderData: keepPreviousData,
  });
  const rows = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;

  const openId = search.get("open") ?? undefined;
  const creating = manager && search.get("new") === "1";
  const closeDrawer = () => router.replace("/app/tasks");

  const filter = (change: () => void) => {
    change();
    setPage(1);
  };
  async function move(id: string, next: TaskStatus) {
    try {
      await api(`/tasks/${id}`, "PATCH", { status: next });
      await queries.invalidateQueries({ queryKey: ["tasks"] });
    } catch (error) {
      toast(messageOf(error));
    }
  }
  const header = (field: string, label: string) => (
    <SortHeader
      label={label}
      direction={sort.field === field ? sort.direction : undefined}
      onSort={() =>
        filter(() =>
          setSort({
            field,
            direction: sort.field === field && sort.direction === "asc" ? "desc" : "asc",
          }),
        )
      }
    />
  );
  const open = (id: string) => router.push(`/app/tasks?open=${id}`);
  const activeCount = [assignee, priority, due, board ? ALL : status].filter(
    (v) => v !== ALL,
  ).length;
  const filtered = activeCount > 0 || Boolean(q);

  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">Tasks</h1>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-64">
          <Search
            size={16}
            strokeWidth={1.5}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-grey-50"
          />
          <Input
            aria-label="Search tasks"
            placeholder="Task title"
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

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="secondary" aria-label="Filter tasks" className="shrink-0">
              <SlidersHorizontal size={16} strokeWidth={1.5} />
              <span>Filter</span>
              {activeCount > 0 && (
                <span className="rounded bg-ink px-1.5 py-0.5 font-mono text-xs leading-none text-paper">
                  {activeCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-72"
            onPointerDownOutside={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('[role="listbox"]')) e.preventDefault();
            }}
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-grey-85 pb-2">
                <span className="text-sm font-semibold">Filters</span>
                <button
                  type="button"
                  disabled={activeCount === 0}
                  onClick={() =>
                    filter(() => {
                      setAssignee(ALL);
                      setPriority(ALL);
                      setDue(ALL);
                      setStatus(ALL);
                    })
                  }
                  className="text-xs text-grey-50 hover:text-ink hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40"
                >
                  Reset all
                </button>
              </div>
              {manager && (
                <div className="flex flex-col gap-1">
                  <label htmlFor="f-assignee" className="text-xs font-medium text-grey-50">
                    Assigned to
                  </label>
                  <Select
                    id="f-assignee"
                    aria-label="Assigned to"
                    value={assignee}
                    onValueChange={(v) => filter(() => setAssignee(v))}
                    options={[
                      { value: ALL, label: "Everyone" },
                      { value: "me", label: "Me" },
                      ...(people.data ?? []).map((p) => ({ value: p.id, label: p.name })),
                    ]}
                  />
                </div>
              )}
              <div className="flex flex-col gap-1">
                <label htmlFor="f-priority" className="text-xs font-medium text-grey-50">
                  Priority
                </label>
                <Select
                  id="f-priority"
                  aria-label="Priority"
                  value={priority}
                  onValueChange={(v) => filter(() => setPriority(v))}
                  options={[{ value: ALL, label: "Any priority" }, ...options(PRIORITY)]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="f-due" className="text-xs font-medium text-grey-50">
                  Due date
                </label>
                <Select
                  id="f-due"
                  aria-label="Due date"
                  value={due}
                  onValueChange={(v) => filter(() => setDue(v))}
                  options={[
                    { value: ALL, label: "Any due date" },
                    { value: "today", label: "Due today" },
                    { value: "overdue", label: "Overdue" },
                    { value: "week", label: "This week" },
                  ]}
                />
              </div>
              {!board && (
                <div className="flex flex-col gap-1">
                  <label htmlFor="f-status" className="text-xs font-medium text-grey-50">
                    Status
                  </label>
                  <Select
                    id="f-status"
                    aria-label="Status"
                    value={status}
                    onValueChange={(v) => filter(() => setStatus(v))}
                    options={[{ value: ALL, label: "Any status" }, ...options(TASK_STATUS)]}
                  />
                </div>
              )}
            </div>
          </PopoverContent>
        </Popover>

        <div className="ml-auto flex items-center gap-2">
          <div
            role="group"
            aria-label="View"
            className="flex h-9 overflow-hidden rounded border border-ink"
          >
            {(
              [
                ["table", "Table view", List],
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
          {manager && <Button onClick={() => router.push("/app/tasks?new=1")}>New task</Button>}
        </div>
      </div>

      {queryState(list) ??
        (rows.length === 0 ? (
          <EmptyState
            message={
              filtered ? "No tasks match." : manager ? "No tasks yet." : "No tasks assigned to you."
            }
          />
        ) : board ? (
          <Board rows={rows} total={total} onOpen={open} onMove={move} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {header("priority", "Priority")}
                  {header("title", "Task")}
                  <Th>Client</Th>
                  <Th>Assigned to</Th>
                  {header("dueDate", "Due date")}
                  {header("status", "Status")}
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <Tr key={t.id}>
                    <Td>{t.priority === "URGENT" ? <Badge>Urgent</Badge> : "Normal"}</Td>
                    <Td>
                      <button
                        type="button"
                        className="text-left font-semibold hover:underline"
                        onClick={() => open(t.id)}
                      >
                        {t.title}
                      </button>
                      {t.project && <p className="text-xs text-grey-50">{t.project.title}</p>}
                    </Td>
                    <Td>{t.client?.name ?? "-"}</Td>
                    <Td>{t.assignee.name}</Td>
                    <Td mono className={cn(late(t) && "text-error")}>
                      {t.dueDate ? showDate(t.dueDate) : "-"}
                    </Td>
                    <Td>{TASK_STATUS[t.status]}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={25} total={total} onPage={setPage} />
          </>
        ))}

      <TaskDrawer
        open={creating || Boolean(openId)}
        taskId={openId}
        projectId={search.get("projectId") ?? undefined}
        onClose={closeDrawer}
      />
    </div>
  );
}

function Board({
  rows,
  total,
  onOpen,
  onMove,
}: {
  rows: TaskRow[];
  total: number;
  onOpen: (id: string) => void;
  onMove: (id: string, status: TaskStatus) => void;
}) {
  return (
    <>
      {total > rows.length && (
        <p className="text-xs text-grey-50">
          Showing the first {rows.length} of {total}. Filter to see the rest.
        </p>
      )}
      <div className="grid grid-cols-3 gap-3 max-md:grid-cols-1">
        {options(TASK_STATUS).map(({ value, label }) => {
          const cards = rows.filter((t) => t.status === value);
          return (
            <section
              key={value}
              aria-label={label}
              className="flex min-h-48 min-w-0 flex-col rounded border border-grey-85"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (id && !cards.some((t) => t.id === id)) onMove(id, value as TaskStatus);
              }}
            >
              <h2 className="flex items-center justify-between border-b border-grey-85 bg-grey-95 px-2 py-2 text-label font-semibold tracking-wider text-grey-50 uppercase">
                {label} <span className="font-mono text-ink">{cards.length}</span>
              </h2>
              <div className="flex flex-col gap-2 p-2">
                {cards.length === 0 && <p className="px-1 py-2 text-xs text-grey-50">Empty</p>}
                {cards.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                    onClick={() => onOpen(t.id)}
                    className="flex flex-col gap-1 rounded border border-grey-85 p-2 text-left hover:border-ink"
                  >
                    <p className="flex items-start justify-between gap-2 font-semibold">
                      <span className="min-w-0">{t.title}</span>
                      {t.priority === "URGENT" && <Badge>Urgent</Badge>}
                    </p>
                    <p className="truncate text-xs text-grey-50">
                      {t.client?.name ?? t.project?.title ?? "No project"} · {t.assignee.name}
                    </p>
                    <p className={cn("font-mono text-xs", late(t) && "text-error")}>
                      {t.dueDate ? showDate(t.dueDate) : "No due date"}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
