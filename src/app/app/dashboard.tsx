"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity as ActivityIcon,
  CalendarClock,
  FileCheck,
  FolderKanban,
  ListChecks,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { queryState } from "@/components/data/query-state";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api, BACKGROUND } from "@/lib/api";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { cn } from "@/lib/cn";
import { useMe } from "@/lib/me";
import { describe, showDate, type Activity, type Project } from "@/lib/work";

type Data = {
  hasClients: boolean;
  stats: { openProjects: number; dueIn7: number; overdue: number; documentsWaiting: number };
  dueSoon: Project[];
  needsReview: { id: string; name: string; client: string; projectId: string; at: string }[];
  team: { id: string; name: string; online: boolean; task: string | null }[];
  activity: Activity[];
  openTasks: number;
  myTasks: {
    id: string;
    title: string;
    priority: "NORMAL" | "URGENT";
    status: "OPEN" | "IN_PROGRESS";
    dueDate: string | null;
    overdue: boolean;
    client: string | null;
  }[];
};

const time = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

function ago(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / 1440)} d ago`;
}

/** A bordered card with an icon, a title and a link to the full list. */
function Card({
  icon: Icon,
  title,
  count,
  href,
  linkLabel = "View all",
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  count?: number;
  href?: Route;
  linkLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded border border-grey-85", className)}>
      <header className="flex items-center gap-2 border-b border-grey-85 px-3 py-2">
        <span className="flex size-7 items-center justify-center rounded bg-grey-95">
          <Icon size={16} aria-hidden />
        </span>
        <h2 className="flex-1 font-semibold">
          {title}
          {count !== undefined && <span className="ml-2 font-mono text-grey-50">{count}</span>}
        </h2>
        {href && (
          <Link href={href} className="whitespace-nowrap hover:underline">
            {linkLabel} <span aria-hidden>&rarr;</span>
          </Link>
        )}
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  );
}

/** Fills the card and centres its message, so a short list does not leave a blank box. */
function Empty({
  icon: Icon,
  title,
  message,
  action,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-1 px-4 py-6 text-center">
      <span className="mb-1 flex size-10 items-center justify-center rounded bg-grey-95">
        <Icon size={16} aria-hidden />
      </span>
      <p className="font-semibold">{title}</p>
      <p className="text-grey-50">{message}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => (
  <li className="flex items-center gap-3 border-b border-grey-85 px-3 py-2 last:border-b-0">
    {children}
  </li>
);

function GettingStarted() {
  const steps: [string, string, Route, string][] = [
    ["1", "Create your first project", "/app/projects/new", "New project"],
    ["2", "Start a project for the client", "/app/projects", "Projects"],
    ["3", "Invite your team", "/app/owner/team", "Team"],
  ];
  return (
    <Card icon={ListChecks} title="Get started">
      <ul>
        {steps.map(([n, text, href, label]) => (
          <Row key={n}>
            <span className="font-mono text-grey-50">{n}</span>
            <span className="flex-1">{text}</span>
            <Link
              href={href}
              className={buttonVariants({ variant: n === "1" ? "primary" : "secondary" })}
            >
              {label}
            </Link>
          </Row>
        ))}
      </ul>
    </Card>
  );
}

/** S10 */
export function Dashboard() {
  const router = useRouter();
  const { role } = useMe();
  useEffect(() => {
    if (role === "STAFF") router.replace("/app/my-work");
  }, [role, router]);
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<Data>("/dashboard", "GET", undefined, BACKGROUND),
    refetchInterval: 60_000,
    enabled: role !== "STAFF",
  });
  if (role === "STAFF") return null;
  const waiting = queryState(query, <DashboardSkeleton />);
  const title = <h1 className="mb-4 text-title">Dashboard</h1>;
  if (waiting) {
    return (
      <div className="flex flex-1 flex-col">
        {title}
        {waiting}
      </div>
    );
  }
  const d = query.data!;

  const stats: [string, number, string, Route, LucideIcon, boolean][] = [
    [
      "Open projects",
      d.stats.openProjects,
      "not filed or closed",
      "/app/projects",
      FolderKanban,
      false,
    ],
    ["Due in 7 days", d.stats.dueIn7, "projects", "/app/projects?quick=week", CalendarClock, false],
    [
      "Overdue",
      d.stats.overdue,
      "need attention",
      "/app/projects?quick=overdue",
      TriangleAlert,
      d.stats.overdue > 0,
    ],
    ["Documents to review", d.stats.documentsWaiting, "waiting", "/app/review", FileCheck, false],
  ];

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="sr-only">Dashboard</h1>
      {!d.hasClients && <GettingStarted />}

      <div className="grid grid-cols-4 gap-3 max-xl:grid-cols-2 max-sm:grid-cols-1">
        {stats.map(([label, value, note, href, Icon, alert]) => (
          <Link
            key={label}
            href={href}
            className="flex items-center gap-3 rounded border border-grey-85 p-3 hover:bg-grey-95"
          >
            <span className="flex size-10 items-center justify-center rounded bg-grey-95">
              <Icon size={16} aria-hidden />
            </span>
            <span>
              <span className={cn("block font-mono text-stat tabular-nums", alert && "text-error")}>
                {value}
              </span>
              <span className="block text-xs text-grey-50">
                {label}, {note}
              </span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-3 gap-4 max-xl:grid-cols-2 max-md:grid-cols-1">
        <Card icon={ListChecks} title="My tasks" count={d.openTasks} href="/app/my-work">
          {d.myTasks.length === 0 ? (
            <Empty icon={ListChecks} title="No tasks" message="Nothing is assigned to you." />
          ) : (
            <ul>
              {d.myTasks.map((t) => (
                <Row key={t.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      {t.priority === "URGENT" && <span className="font-semibold">Urgent: </span>}
                      {t.title}
                    </p>
                    <p className="truncate text-xs text-grey-50">
                      {t.client ?? "No client"},{" "}
                      {t.status === "IN_PROGRESS" ? "in progress" : "open"}
                    </p>
                  </div>
                  <span
                    className={cn("font-mono text-xs whitespace-nowrap", t.overdue && "text-error")}
                  >
                    {t.dueDate ? showDate(t.dueDate) : "No date"}
                  </span>
                </Row>
              ))}
            </ul>
          )}
        </Card>

        <Card icon={CalendarClock} title="Due soon" href="/app/projects">
          {d.dueSoon.length === 0 ? (
            <Empty
              icon={CalendarClock}
              title={d.hasClients ? "Nothing due" : "No projects yet"}
              message={
                d.hasClients ? "No project has a due date." : "Start a project for a client."
              }
              action={
                <Link href="/app/projects/new" className={buttonVariants({ variant: "secondary" })}>
                  New project
                </Link>
              }
            />
          ) : (
            <ul>
              {d.dueSoon.map((p) => (
                <Row key={p.id}>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/app/projects/${p.id}`}
                      className="block truncate font-semibold hover:underline"
                    >
                      {p.client.name}
                    </Link>
                    <p className="truncate text-xs text-grey-50">
                      {p.service}, FY {p.fy}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={cn(
                        "font-mono text-xs whitespace-nowrap",
                        p.overdueDays > 0 && "text-error",
                      )}
                    >
                      {showDate(p.dueDate)}
                    </span>
                    <span className="[&_[role=progressbar]]:w-14">
                      <Progress done={p.progress.done} total={p.progress.total} />
                    </span>
                  </div>
                </Row>
              ))}
            </ul>
          )}
        </Card>

        <Card
          icon={FileCheck}
          title="Needs review"
          count={d.stats.documentsWaiting}
          href="/app/review"
        >
          {d.needsReview.length === 0 ? (
            <Empty icon={FileCheck} title="Nothing to review" message="No documents are waiting." />
          ) : (
            <ul>
              {d.needsReview.map((r) => (
                <Row key={r.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{r.client}</p>
                    <p className="truncate font-mono text-xs text-grey-50">
                      {r.name}, {ago(r.at)}
                    </p>
                  </div>
                  <Link href="/app/review" className="underline">
                    Review
                  </Link>
                </Row>
              ))}
            </ul>
          )}
        </Card>

        <Card icon={Users} title="Who is working" href="/app/owner/team" linkLabel="Team">
          {d.team.length === 0 ? (
            <Empty
              icon={Users}
              title="No team members"
              message="Invite your staff to see who is working."
              action={
                <Link href="/app/owner/team" className={buttonVariants({ variant: "secondary" })}>
                  Invite team
                </Link>
              }
            />
          ) : (
            <ul>
              {d.team.map((u) => (
                <Row key={u.id}>
                  <span
                    role="img"
                    aria-label={u.online ? "Logged in" : "Not logged in"}
                    className={cn("size-2 shrink-0 border border-ink", u.online && "bg-ink")}
                  />
                  <span className="flex-1 truncate">{u.name}</span>
                  <span className="truncate text-xs text-grey-50">
                    {u.task ?? "No task running"}
                  </span>
                </Row>
              ))}
            </ul>
          )}
        </Card>
        <Card icon={ActivityIcon} title="Recent activity" className="col-span-2 max-md:col-span-1">
          {d.activity.length === 0 ? (
            <Empty
              icon={ActivityIcon}
              title="No activity yet"
              message="Activity from your team will show here."
            />
          ) : (
            <ul>
              {d.activity.map((a) => (
                <Row key={a.id}>
                  <span className="flex-1">{describe(a)}</span>
                  <span className="font-mono text-xs whitespace-nowrap text-grey-50">
                    {showDate(a.at)} {time.format(new Date(a.at))}
                  </span>
                </Row>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
