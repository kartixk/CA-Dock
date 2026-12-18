/** Dates here are India days written as YYYY-MM-DD, the same as the server's attendance days. */
export const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const addDaysIso = (iso: string, days: number) =>
  new Date(utc(iso).getTime() + days * 86_400_000).toISOString().slice(0, 10);
export const monthRange = (iso: string): [string, string] => {
  const d = utc(iso);
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)];
};
/** Monday to Sunday containing the date. */
export const weekRange = (iso: string): [string, string] => {
  const monday = addDaysIso(iso, -((utc(iso).getUTCDay() + 6) % 7));
  return [monday, addDaysIso(monday, 6)];
};
export const showIso = (iso: string) => iso.split("-").reverse().join("/");

/** 462 becomes 07:42. */
export const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export const clock = (value: string | null) =>
  value
    ? new Date(value).toLocaleTimeString("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

/** Link to a CSV the server builds; the session cookie goes along with the click. */
export const downloadUrl = (path: string) => `${process.env.NEXT_PUBLIC_API_URL}${path}`;

export type Status = "PRESENT" | "HALF" | "ABSENT" | "LEAVE";
export const STATUS_LABEL: Record<Status, string> = {
  PRESENT: "Present",
  HALF: "Half day",
  ABSENT: "Absent",
  LEAVE: "Leave",
};
export const STATUS_LETTER: Record<Status, string> = {
  PRESENT: "P",
  HALF: "H",
  ABSENT: "A",
  LEAVE: "L",
};

export type Cell = {
  date: string;
  status: Status | null;
  workedMinutes: number;
  idleMinutes: number;
  firstLogin: string | null;
  lastLogout: string | null;
  late: boolean;
  weekend: boolean;
};
export type AttendanceData = {
  hours: {
    start: string;
    end: string;
    lateAfter: string;
    halfDayMinutes: number;
    idleMinutes: number;
  };
  rows: { user: { id: string; name: string; role: string }; cells: Cell[] }[];
};
export type Leave = {
  id: string;
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  user: { id: string; name: string } | null;
};

export const ACTION_LABEL: Record<string, string> = {
  CLIENT_CREATED: "Added client",
  CLIENT_UPDATED: "Updated client",
  CLIENT_NOTE_ADDED: "Added client note",
  CLIENT_NOTE: "Client sent a note",
  CLIENT_EXPORT: "Exported clients",
  PROJECT_CREATED: "Created project",
  PROJECT_UPDATED: "Updated project",
  PROJECT_STATUS: "Moved project",
  NODE_STATUS: "Ticked node",
  NODE_NOTE: "Wrote node note",
  DOCUMENT_UPLOADED: "Uploaded file",
  DOCUMENT_ACCEPTED: "Accepted document",
  DOCUMENT_REJECTED: "Rejected document",
  DOCUMENT_MOVED: "Moved document",
  DOCUMENT_DELETED: "Deleted document",
  LINK_CREATED: "Made upload link",
  LINK_SENT: "Sent link",
  LINK_REVOKED: "Revoked link",
  TASK_CREATED: "Created task",
  TASK_STATUS: "Changed task",
  PAN_REVEAL: "Revealed PAN",
  FILE_DOWNLOAD: "Downloaded file",
  FILE_DELETE: "Deleted file",
};
export const actionLabel = (action: string) =>
  ACTION_LABEL[action] ??
  action
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

export type ActivityRow = {
  id: string;
  at: string;
  action: string;
  userName: string;
  clientName: string | null;
  projectName: string | null;
  meta: Record<string, string | number>;
};
export type ActivityData = {
  rows: ActivityRow[];
  summary: {
    user: { id: string; name: string };
    nodes: number;
    documents: number;
    tasks: number;
  }[];
  people: { id: string; name: string }[];
  actions: string[];
};
export const detailOf = (r: ActivityRow) =>
  String(r.meta.file ?? r.meta.label ?? r.meta.title ?? "") +
  (r.action === "NODE_STATUS" && r.meta.status === "DONE" ? " (done)" : "");

export const SERVICE_LABEL: Record<string, string> = {
  gst_monthly: "GST monthly returns",
  tds_quarterly: "TDS quarterly returns",
  itr_individual_no_audit: "ITR for individuals (no audit)",
  bookkeeping_monthly: "Monthly bookkeeping",
  company_incorporation: "Company incorporation",
};
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export type SettingsData = {
  workingHours: {
    start: string;
    end: string;
    lateAfter: string;
    halfDayMinutes: number;
    idleMinutes: number;
  };
  services: string[];
  localisation: { currency: string; language: string; dateFormat: string; fyStartMonth: number };
  security: { sessionHours: number; idleMinutes: number; requirePin: boolean };
  emailDomain: {
    domain: string;
    status: "NOT_VERIFIED" | "VERIFIED";
    records: { type: string; name: string; value: string; priority?: number }[];
  };
  billing: { plan: string; seatsUsed: number };
};
export type FirmData = {
  name: string;
  registrationNumber: string;
  gstin: string;
  address: string;
  state: string;
  city: string;
  phone: string;
};
