"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { DocumentsTab } from "@/components/documents/documents-tab";
import { ChecklistTab } from "@/components/projects/checklist";
import { LinkModal } from "@/components/projects/link-modal";
import { ProjectTasks } from "@/components/tasks/project-tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatINR } from "@/lib/format";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { api, messageOf } from "@/lib/api";
import { DetailSkeleton } from "@/components/ui/skeletons";
import { useMe } from "@/lib/me";
import {
  describe,
  options,
  PROJECT_STATUS,
  showDate,
  type Activity,
  type Project,
} from "@/lib/work";

/** S17 */
export function ProjectSummary({ id }: { id: string }) {
  const { role } = useMe();
  const canEdit = role !== "STAFF";
  const toast = useToast();
  const router = useRouter();
  const queries = useQueryClient();
  const [linking, setLinking] = useState(false);
  const project = useQuery({
    queryKey: ["project", id],
    queryFn: () => api<Project>(`/projects/${id}`),
  });

  const waiting = queryState(project, <DetailSkeleton side={false} />);
  if (waiting) return waiting;
  const p = project.data!;

  async function move(status: string) {
    try {
      await api(`/projects/${id}/status`, "PATCH", { status });
      await queries.invalidateQueries();
      toast("Status changed");
    } catch (error) {
      toast(messageOf(error));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`/app/clients/${p.client.id}`} className="text-grey-50 hover:underline">
            {p.client.name}
          </Link>
          <h1 className="text-title">{p.title}</h1>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setLinking(true)}>
              Send upload link
            </Button>
            <Button
              variant="secondary"
              onClick={() => router.push(`/app/tasks?new=1&projectId=${id}`)}
            >
              Add task
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span>
          {p.service}, FY <span className="font-mono">{p.fy}</span>
        </span>
        {canEdit ? (
          <Select
            aria-label="Status"
            className="w-44"
            value={p.status}
            onValueChange={move}
            options={options(PROJECT_STATUS)}
          />
        ) : (
          <Badge>{PROJECT_STATUS[p.status]}</Badge>
        )}
        <span>
          Due <span className="font-mono">{showDate(p.dueDate)}</span>
        </span>
        <Progress done={p.progress.done} total={p.progress.total} />
      </div>
      {role === "ADMIN" && <Fee id={id} fee={p.fee ?? null} />}
      <p>
        Manager: {p.manager?.name ?? "-"}. Staff: {p.staff.map((s) => s.name).join(", ") || "-"}.
      </p>

      <Tabs defaultValue="checklist">
        <TabsList>
          <TabsTrigger value="checklist">Checklist</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="checklist">
          <ChecklistTab project={p} canOverride={canEdit} />
        </TabsContent>
        <TabsContent value="documents">
          <DocumentsTab projectId={id} canEdit={canEdit} />
        </TabsContent>
        <TabsContent value="tasks">
          <ProjectTasks projectId={id} />
        </TabsContent>
        <TabsContent value="activity">
          <ActivityTab projectId={id} />
        </TabsContent>
      </Tabs>

      <LinkModal
        clientId={p.client.id}
        startWith={id}
        open={linking}
        onClose={() => setLinking(false)}
      />
    </div>
  );
}

function ActivityTab({ projectId }: { projectId: string }) {
  const activity = useQuery({
    queryKey: ["activity", projectId],
    queryFn: () => api<Activity[]>(`/projects/${projectId}/activity`),
  });
  return (
    queryState(activity) ??
    (activity.data!.length === 0 ? (
      <EmptyState message="No activity on this project yet." />
    ) : (
      <ul>
        {activity.data!.map((a) => (
          <li key={a.id} className="border-b border-grey-85 py-1">
            {describe(a)}, <span className="font-mono text-xs">{showDate(a.at)}</span>
          </li>
        ))}
      </ul>
    ))
  );
}

/** The agreed fee for this project. Admins and managers only; it is encrypted on the server. */
function Fee({ id, fee }: { id: string; fee: number | null }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  async function save(value: number | "") {
    try {
      await api(`/projects/${id}`, "PATCH", { fee: value });
      await queries.invalidateQueries({ queryKey: ["project", id] });
      setEditing(false);
      toast("Fee saved");
    } catch (error) {
      toast(messageOf(error));
    }
  }
  if (!editing) {
    return (
      <p className="flex items-center gap-2">
        Fee: <span className="font-mono">{fee === null ? "-" : formatINR(fee)}</span>
        <Button
          variant="ghost"
          className="h-auto px-0 underline"
          onClick={() => {
            setText(fee === null ? "" : String(fee));
            setEditing(true);
          }}
        >
          {fee === null ? "Set fee" : "Change"}
        </Button>
      </p>
    );
  }
  const typed = text.replace(/[,\s]/g, "");
  const value = typed === "" ? "" : Number(typed);
  return (
    <div className="flex items-center gap-2">
      <span>Fee (INR)</span>
      <Input
        aria-label="Fee in rupees"
        inputMode="decimal"
        className="w-40 font-mono"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button disabled={value !== "" && !Number.isFinite(value)} onClick={() => void save(value)}>
        Save
      </Button>
      <Button variant="secondary" onClick={() => setEditing(false)}>
        Cancel
      </Button>
    </div>
  );
}
