"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { ProjectTable } from "@/components/projects/project-table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, SortHeader, Table, Td, Th, Tr } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { api, apiList, messageOf, params } from "@/lib/api";
import { useDebounced } from "@/lib/query";
import { options, showDate, TASK_STATUS, type Project, type TaskStatus } from "@/lib/work";

type Task = {
  id: string;
  title: string;
  priority: "NORMAL" | "URGENT";
  status: TaskStatus;
  dueDate: string | null;
  project: { id: string; title: string } | null;
  client: { name: string } | null;
};

export function MyWork() {
  return (
    <>
      <div className="mb-3 flex items-center justify-end gap-3">
        <h1 className="sr-only">My work</h1>
        <Link href="/app/review" className={buttonVariants({ variant: "secondary" })}>
          Review documents
        </Link>
      </div>
      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">Tasks assigned to me</TabsTrigger>
          <TabsTrigger value="projects">My projects</TabsTrigger>
        </TabsList>
        <TabsContent value="tasks">
          <Tasks />
        </TabsContent>
        <TabsContent value="projects">
          <Projects />
        </TabsContent>
      </Tabs>
    </>
  );
}

function Tasks() {
  const toast = useToast();
  const queries = useQueryClient();
  const [due, setDue] = useState("all");
  const [text, setText] = useState("");
  const [sort, setSort] = useState({ field: "dueDate", direction: "asc" as "asc" | "desc" });
  const [page, setPage] = useState(1);
  const q = useDebounced(text);
  const url = `/tasks${params({ assignee: "me", due, q, page, sort: `${sort.field}:${sort.direction}` })}`;
  const list = useQuery({
    queryKey: ["tasks", url],
    queryFn: () => apiList<Task>(url),
    placeholderData: keepPreviousData,
  });

  async function setStatus(id: string, status: string) {
    try {
      await api(`/tasks/${id}`, "PATCH", { status });
      await queries.invalidateQueries();
    } catch (error) {
      toast(messageOf(error));
    }
  }

  const header = (field: string, label: string) => (
    <SortHeader
      label={label}
      direction={sort.field === field ? sort.direction : undefined}
      onSort={() =>
        setSort({
          field,
          direction: sort.field === field && sort.direction === "asc" ? "desc" : "asc",
        })
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          aria-label="Search tasks"
          placeholder="Task"
          className="max-w-52"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Due"
          className="w-40"
          value={due}
          onValueChange={(v) => {
            setDue(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "All" },
            { value: "today", label: "Due today" },
            { value: "overdue", label: "Overdue" },
            { value: "week", label: "This week" },
          ]}
        />
      </div>
      {queryState(list) ??
        (list.data!.data.length === 0 ? (
          <EmptyState
            message={due === "all" && !q ? "No tasks assigned to you." : "No tasks match."}
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {header("priority", "Priority")}
                  {header("title", "Task")}
                  <Th>Client</Th>
                  <Th>Project</Th>
                  {header("dueDate", "Due date")}
                  {header("status", "Status")}
                </tr>
              </thead>
              <tbody>
                {list.data!.data.map((t) => (
                  <Tr key={t.id}>
                    <Td>{t.priority === "URGENT" && <Badge>Urgent</Badge>}</Td>
                    <Td className="font-semibold">{t.title}</Td>
                    <Td>{t.client?.name ?? "-"}</Td>
                    <Td>{t.project?.title ?? "-"}</Td>
                    <Td mono>{showDate(t.dueDate)}</Td>
                    <Td>
                      <Select
                        aria-label={`Status of ${t.title}`}
                        className="h-8 w-36"
                        value={t.status}
                        onValueChange={(v) => setStatus(t.id, v)}
                        options={options(TASK_STATUS)}
                      />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={25} total={list.data!.meta.total} onPage={setPage} />
          </>
        ))}
    </div>
  );
}

function Projects() {
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["projects", "mine", page],
    queryFn: () => apiList<Project>(`/projects${params({ assigneeId: "me", page })}`),
    placeholderData: keepPreviousData,
  });
  return (
    queryState(list) ??
    (list.data!.data.length === 0 ? (
      <EmptyState message="No projects assigned to you." />
    ) : (
      <>
        <ProjectTable projects={list.data!.data} />
        <Pagination page={page} pageSize={25} total={list.data!.meta.total} onPage={setPage} />
      </>
    ))
  );
}
