import { formatDate } from "./format";

export type ClientType = "INDIVIDUAL" | "PROPRIETOR" | "FIRM" | "COMPANY";
export type ProjectStatus =
  "NOT_STARTED" | "COLLECTING_DOCS" | "IN_PROGRESS" | "READY_TO_FILE" | "FILED" | "CLOSED";
export type TaskStatus = "OPEN" | "IN_PROGRESS" | "DONE";

export type Project = {
  id: string;
  title: string;
  client: { id: string; name: string };
  service: string;
  serviceKey: string;
  fy: string;
  status: ProjectStatus;
  dueDate: string | null;
  progress: { done: number; total: number };
  manager: { id: string; name: string } | null;
  staff: { id: string; name: string }[];
  overdueDays: number;
  /** Agreed fee in rupees; only sent to admins and managers. */
  fee?: number | null;
};

export type Person = { id: string; name: string; role: "ADMIN" | "MANAGER" | "STAFF" };

export const CLIENT_TYPES: Record<ClientType, string> = {
  INDIVIDUAL: "Individual",
  PROPRIETOR: "Proprietor",
  FIRM: "Firm",
  COMPANY: "Company",
};
export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  NOT_STARTED: "Not started",
  COLLECTING_DOCS: "Collecting docs",
  IN_PROGRESS: "In progress",
  READY_TO_FILE: "Ready to file",
  FILED: "Filed",
  CLOSED: "Closed",
};
export const TASK_STATUS: Record<TaskStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export type NodeStatus = "PENDING" | "IN_PROGRESS" | "DONE" | "NOT_APPLICABLE";
export const NODE_STATUS: Record<NodeStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  DONE: "Done",
  NOT_APPLICABLE: "Not applicable",
};

export type ChecklistNode = {
  key: string;
  type: "DOCUMENT" | "PROCESS" | "FINAL";
  label: string;
  hint?: string;
  stage: string;
  status: NodeStatus;
  note: string;
  doneBy: string | null;
  doneAt: string | null;
  overrideReason: string | null;
  documents: { id: string; name: string; status: string }[];
  accepted: number;
  waitingFor: string[];
};
export type Checklist = { nodes: ChecklistNode[]; edges: [string, string][] };

export type Doc = {
  id: string;
  name: string;
  size: number;
  mime: string;
  nodeKey: string | null;
  status: "RECEIVED" | "ACCEPTED" | "REJECTED";
  scanStatus: string;
  rejectReason: string | null;
  uploadedBy: string;
  at: string;
  project: { id: string; title: string };
  client: string;
};

export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

export const showDate = (value: string | null) => (value ? formatDate(new Date(value)) : "-");

/** Financial years around today, newest first. April starts a new one. */
export function financialYears(now = new Date()) {
  const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return [start + 1, start, start - 1, start - 2].map(
    (y) => `${y}-${String((y + 1) % 100).padStart(2, "0")}`,
  );
}
export const currentFy = () => financialYears()[1]!;

export type Activity = {
  id: string;
  at: string;
  action: string;
  userName: string;
  clientName: string | null;
  meta: Record<string, string | number>;
};

/** One plain sentence per activity line (PRD S10). */
export function describe({ action, userName, clientName, meta }: Activity) {
  const on = clientName ? ` on ${clientName}` : "";
  const status = String(meta.status ?? "");
  switch (action) {
    case "CLIENT_CREATED":
      return `${userName} added client ${clientName}`;
    case "CLIENT_UPDATED":
      return `${userName} updated client ${clientName}`;
    case "CLIENT_NOTE_ADDED":
      return `${userName} added a note${on}`;
    case "PROJECT_CREATED":
      return `${userName} created ${meta.title}`;
    case "PROJECT_UPDATED":
      return `${userName} updated ${meta.title}`;
    case "PROJECT_STATUS":
      return `${userName} moved ${meta.title} to ${PROJECT_STATUS[status as ProjectStatus]}`;
    case "TASK_STATUS":
      return `${userName} marked "${meta.title}" as ${TASK_STATUS[status as TaskStatus]}${on}`;
    case "NODE_STATUS":
      return status === "DONE"
        ? `${userName} ticked ${meta.label}${on}${meta.reason ? ` (${meta.reason})` : ""}`
        : `${userName} set ${meta.label} to ${NODE_STATUS[status as NodeStatus]}${on}`;
    case "NODE_NOTE":
      return `${userName} wrote a note on ${meta.label}${on}`;
    case "DOCUMENT_UPLOADED":
      return `${userName} uploaded ${meta.file}${on}`;
    case "DOCUMENT_ACCEPTED":
      return `${userName} accepted ${meta.file}${on}`;
    case "DOCUMENT_REJECTED":
      return `${userName} rejected ${meta.file}: ${meta.reason}`;
    case "DOCUMENT_MOVED":
      return `${userName} moved ${meta.file}${on}`;
    case "DOCUMENT_DELETED":
      return `${userName} deleted ${meta.file}${on}`;
    case "LINK_CREATED":
      return `${userName} created an upload link${on}`;
    case "LINK_SENT":
      return `${userName} emailed the upload link${on}`;
    case "LINK_REVOKED":
      return `${userName} revoked the upload link${on}`;
    case "CLIENT_NOTE":
      return `${clientName} sent a note: ${meta.note}`;
    default:
      return `${userName}: ${action}${on}`;
  }
}

/** DD/MM/YYYY HH:MM (24 hour), for logs. */
export const showDateTime = (value: string) => {
  const at = new Date(value);
  return `${formatDate(at)} ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};
