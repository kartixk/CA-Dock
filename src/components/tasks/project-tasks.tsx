"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { apiList, params } from "@/lib/api";
import type { TaskRow } from "@/lib/tasks";
import { showDate, TASK_STATUS } from "@/lib/work";

/** The tasks of one project (tab on S17). Opening a row opens the drawer on the Tasks page. */
export function ProjectTasks({ projectId }: { projectId: string }) {
  const router = useRouter();
  const list = useQuery({
    queryKey: ["tasks", "project", projectId],
    queryFn: () => apiList<TaskRow>(`/tasks${params({ projectId, pageSize: 100 })}`),
  });
  return (
    queryState(list) ??
    (list.data!.data.length === 0 ? (
      <EmptyState message="No tasks for this project." />
    ) : (
      <Table>
        <thead>
          <tr>
            <Th>Task</Th>
            <Th>Assigned to</Th>
            <Th>Due date</Th>
            <Th>Status</Th>
          </tr>
        </thead>
        <tbody>
          {list.data!.data.map((t) => (
            <Tr key={t.id}>
              <Td>
                <button
                  type="button"
                  className="text-left font-semibold hover:underline"
                  onClick={() => router.push(`/app/tasks?open=${t.id}`)}
                >
                  {t.title}
                </button>{" "}
                {t.priority === "URGENT" && <Badge>Urgent</Badge>}
              </Td>
              <Td>{t.assignee.name}</Td>
              <Td mono>{t.dueDate ? showDate(t.dueDate) : "-"}</Td>
              <Td>{TASK_STATUS[t.status]}</Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    ))
  );
}
