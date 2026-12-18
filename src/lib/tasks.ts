import type { TaskStatus } from "./work";

export type TaskPriority = "NORMAL" | "URGENT";
export type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  nodeKey: string | null;
  project: { id: string; title: string } | null;
  client: { id: string; name: string } | null;
  assignee: { id: string; name: string };
  assignedBy: { id: string; name: string };
  createdAt: string;
};
export type TaskDetail = TaskRow & {
  comments: { id: string; body: string; createdAt: string; author: { id: string; name: string } }[];
};

export const PRIORITY: Record<TaskPriority, string> = { NORMAL: "Normal", URGENT: "Urgent" };
