"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { api, apiList, ApiError, messageOf, params } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useDebounced } from "@/lib/query";
import { PRIORITY, type TaskDetail, type TaskPriority } from "@/lib/tasks";
import {
  options,
  showDate,
  showDateTime,
  TASK_STATUS,
  type Person,
  type Project,
} from "@/lib/work";

const NONE = "none";

/** S20 right-hand drawer: create a task, or open one to edit, change status and comment. */
export function TaskDrawer({
  open,
  taskId,
  projectId,
  onClose,
}: {
  open: boolean;
  /** Set to open an existing task; empty to make a new one. */
  taskId?: string;
  /** Pre-fills the project of a new task. */
  projectId?: string;
  onClose: () => void;
}) {
  return (
    <Drawer
      trigger={<span />}
      title={taskId ? "Task" : "New task"}
      open={open}
      onOpenChange={(next) => !next && onClose()}
    >
      {taskId ? (
        <Existing key={taskId} taskId={taskId} />
      ) : (
        <Form key={projectId ?? "new"} projectId={projectId} onDone={onClose} />
      )}
    </Drawer>
  );
}

type Draft = {
  title: string;
  description: string;
  projectId: string;
  nodeKey: string;
  assigneeId: string;
  dueDate: string;
  priority: TaskPriority;
};

function ProjectPicker({
  value,
  onChange,
}: {
  value: { id: string; title: string } | null;
  onChange: (p: { id: string; title: string } | null) => void;
}) {
  const [text, setText] = useState("");
  const q = useDebounced(text);
  const found = useQuery({
    queryKey: ["project-pick", q],
    queryFn: () => apiList<Project>(`/projects${params({ q, pageSize: 6 })}`),
    enabled: !value && q.length > 0,
  });
  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded border border-grey-85 px-2 py-1.5">
        <span className="truncate">{value.title}</span>
        <button type="button" aria-label="Remove project" onClick={() => onChange(null)}>
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <Input
        placeholder="Search by client or service"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {q && found.data && (
        <ul className="border border-grey-85">
          {found.data.data.length === 0 && <li className="px-2 py-1.5 text-grey-50">No match.</li>}
          {found.data.data.map((p) => (
            <li key={p.id} className="border-b border-grey-85 last:border-b-0">
              <button
                type="button"
                className="w-full px-2 py-1.5 text-left hover:bg-grey-95"
                onClick={() => onChange({ id: p.id, title: p.title })}
              >
                {p.title}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Form({ projectId, onDone }: { projectId?: string; onDone: () => void }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [draft, setDraft] = useState<Draft>({
    title: "",
    description: "",
    projectId: projectId ?? "",
    nodeKey: "",
    assigneeId: "",
    dueDate: "",
    priority: "NORMAL",
  });
  const [project, setProject] = useState<{ id: string; title: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const people = useQuery({ queryKey: ["people"], queryFn: () => api<Person[]>("/users/options") });
  const preset = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api<Project>(`/projects/${projectId}`),
    enabled: Boolean(projectId),
  });
  const shown = project ?? (preset.data ? { id: preset.data.id, title: preset.data.title } : null);
  const effectiveId = shown?.id ?? "";
  const nodes = useQuery({
    queryKey: ["task-nodes", effectiveId],
    queryFn: () =>
      api<{ nodes: { key: string; label: string }[] }>(`/projects/${effectiveId}/nodes`),
    enabled: Boolean(effectiveId),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await api("/tasks", "POST", {
        title: draft.title,
        description: draft.description || undefined,
        projectId: effectiveId || undefined,
        nodeKey: draft.nodeKey || undefined,
        assigneeId: draft.assigneeId,
        dueDate: draft.dueDate || undefined,
        priority: draft.priority,
      });
      await queries.invalidateQueries();
      toast("Task created");
      onDone();
    } catch (err) {
      setErrors(
        err instanceof ApiError && Object.keys(err.fields).length
          ? err.fields
          : { form: messageOf(err) },
      );
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label="Title" error={errors.title}>
        {(c) => (
          <Input
            {...c}
            autoFocus
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        )}
      </Field>
      <Field label="Description (optional)" error={errors.description}>
        {(c) => (
          <Textarea
            {...c}
            rows={3}
            value={draft.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        )}
      </Field>
      <Field label="Assign to" error={errors.assigneeId}>
        {(c) => (
          <Select
            {...c}
            value={draft.assigneeId}
            onValueChange={(v) => set({ assigneeId: v })}
            placeholder="Choose a person"
            options={(people.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Due date (optional)" error={errors.dueDate}>
          {(c) => (
            <Input
              {...c}
              type="date"
              className="font-mono"
              value={draft.dueDate}
              onChange={(e) => set({ dueDate: e.target.value })}
            />
          )}
        </Field>
        <Field label="Priority">
          {(c) => (
            <Select
              {...c}
              value={draft.priority}
              onValueChange={(v) => set({ priority: v as TaskPriority })}
              options={options(PRIORITY)}
            />
          )}
        </Field>
      </div>
      <Field label="Project (optional)" error={errors.projectId}>
        {() => (
          <ProjectPicker
            value={shown}
            onChange={(p) => {
              setProject(p);
              set({ projectId: p?.id ?? "", nodeKey: "" });
            }}
          />
        )}
      </Field>
      {effectiveId && nodes.data && (
        <Field label="Checklist item (optional)" error={errors.nodeKey}>
          {(c) => (
            <Select
              {...c}
              value={draft.nodeKey || NONE}
              onValueChange={(v) => set({ nodeKey: v === NONE ? "" : v })}
              options={[
                { value: NONE, label: "None" },
                ...nodes.data!.nodes.map((n) => ({ value: n.key, label: n.label })),
              ]}
            />
          )}
        </Field>
      )}
      {errors.form && (
        <p role="alert" className="text-error">
          {errors.form}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || !draft.title.trim() || !draft.assigneeId}>
          Create task
        </Button>
      </div>
    </form>
  );
}

function Existing({ taskId }: { taskId: string }) {
  const toast = useToast();
  const queries = useQueryClient();
  const me = useMe();
  const task = useQuery({
    queryKey: ["task", taskId],
    queryFn: () => api<TaskDetail>(`/tasks/${taskId}`),
  });
  const people = useQuery({
    queryKey: ["people"],
    queryFn: () => api<Person[]>("/users/options"),
    enabled: me.role !== "STAFF",
  });
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  async function change(patch: object, done?: string) {
    setBusy(true);
    try {
      await api(`/tasks/${taskId}`, "PATCH", patch);
      await queries.invalidateQueries();
      if (done) toast(done);
    } catch (err) {
      toast(messageOf(err));
    }
    setBusy(false);
  }
  async function post(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/tasks/${taskId}/comments`, "POST", { body: comment });
      setComment("");
      await queries.invalidateQueries({ queryKey: ["task", taskId] });
    } catch (err) {
      toast(messageOf(err));
    }
    setBusy(false);
  }

  const waiting = queryState(task);
  if (waiting) return waiting;
  const t = task.data!;
  const manager = me.role !== "STAFF";

  return (
    <>
      <div>
        <h2 className="text-md font-semibold">{t.title}</h2>
        {t.description && <p className="mt-1 whitespace-pre-wrap">{t.description}</p>}
        <p className="mt-2 text-grey-50">
          {t.client ? `${t.client.name}, ` : ""}
          {t.project?.title ?? "No project"}
        </p>
        <p className="text-grey-50">
          Given by {t.assignedBy.name} on <span className="font-mono">{showDate(t.createdAt)}</span>
        </p>
      </div>

      <div role="group" aria-label="Status" className="grid grid-cols-3 gap-2">
        {options(TASK_STATUS).map(({ value, label }) => (
          <Button
            key={value}
            variant={t.status === value ? "primary" : "secondary"}
            aria-pressed={t.status === value}
            disabled={busy}
            onClick={() => void change({ status: value })}
          >
            {label}
          </Button>
        ))}
      </div>

      {manager ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Assigned to">
            {(c) => (
              <Select
                {...c}
                value={t.assignee.id}
                onValueChange={(v) => void change({ assigneeId: v }, "Reassigned")}
                options={(people.data ?? [{ id: t.assignee.id, name: t.assignee.name }]).map(
                  (p) => ({
                    value: p.id,
                    label: p.name,
                  }),
                )}
              />
            )}
          </Field>
          <Field label="Priority">
            {(c) => (
              <Select
                {...c}
                value={t.priority}
                onValueChange={(v) => void change({ priority: v })}
                options={options(PRIORITY)}
              />
            )}
          </Field>
          <Field label="Due date">
            {(c) => (
              <Input
                {...c}
                type="date"
                className="font-mono"
                defaultValue={t.dueDate ?? ""}
                onBlur={(e) => {
                  if (e.target.value !== (t.dueDate ?? "")) {
                    void change({ dueDate: e.target.value || null });
                  }
                }}
              />
            )}
          </Field>
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-2">
          <div>
            <dt className="text-grey-50">Priority</dt>
            <dd>{PRIORITY[t.priority]}</dd>
          </div>
          <div>
            <dt className="text-grey-50">Due</dt>
            <dd className="font-mono">{t.dueDate ? showDate(t.dueDate) : "-"}</dd>
          </div>
        </dl>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Comments</h3>
        {t.comments.length === 0 && <p className="text-grey-50">No comments yet.</p>}
        <ul>
          {t.comments.map((c) => (
            <li key={c.id} className="border-b border-grey-85 py-2">
              <p className="text-xs text-grey-50">
                {c.author.name} <span className="font-mono">{showDateTime(c.createdAt)}</span>
              </p>
              <p className="whitespace-pre-wrap">{c.body}</p>
            </li>
          ))}
        </ul>
        <form onSubmit={post} className="flex flex-col gap-2">
          <Textarea
            aria-label="Write a comment"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <Button
            type="submit"
            variant="secondary"
            className="self-start"
            disabled={busy || !comment.trim()}
          >
            Add comment
          </Button>
        </form>
      </section>
    </>
  );
}
