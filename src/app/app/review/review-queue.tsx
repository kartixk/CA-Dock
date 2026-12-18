"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { queryState } from "@/components/data/query-state";
import { DocumentPanel } from "@/components/documents/document-panel";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, apiList, messageOf, params } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useDebounced } from "@/lib/query";
import { useMe } from "@/lib/me";
import { showDate, type Doc, type Person, type Project } from "@/lib/work";

/** S19. Keys: J and K move, A accepts, R rejects. */
export function ReviewQueue() {
  const { role } = useMe();
  const canEdit = role !== "STAFF";
  const toast = useToast();
  const queries = useQueryClient();
  const [projectId, setProject] = useState("all");
  const [assigneeId, setAssignee] = useState("all");
  const [order, setOrder] = useState("desc");
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const [index, setIndex] = useState(0);
  const [rejecting, setRejecting] = useState(false);
  const q = useDebounced(text);

  const url = `/documents${params({ q, projectId, assigneeId, page, sort: `createdAt:${order}` })}`;
  const list = useQuery({
    queryKey: ["documents", "queue", url],
    queryFn: () => apiList<Doc>(url),
    placeholderData: keepPreviousData,
  });
  const projects = useQuery({
    queryKey: ["projects", "options"],
    queryFn: () => apiList<Project>("/projects?pageSize=100"),
  });
  const people = useQuery({
    queryKey: ["people"],
    queryFn: () => api<Person[]>("/users/options"),
    enabled: canEdit,
  });

  const rows = list.data?.data ?? [];
  const selected = rows[Math.min(index, rows.length - 1)];

  const select = (next: number) => {
    setIndex(Math.max(0, Math.min(next, rows.length - 1)));
    setRejecting(false);
  };
  const filter = (apply: () => void) => {
    apply();
    setPage(1);
    select(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === "j") select(index + 1);
      if (key === "k") select(index - 1);
      if (!selected) return;
      if (key === "r") {
        e.preventDefault();
        setRejecting(true);
      }
      if (key === "a") {
        api(`/documents/${selected.id}/accept`, "POST")
          .then(() => queries.invalidateQueries({ predicate: (x) => x.queryKey[0] !== "preview" }))
          .then(() => toast(`Accepted ${selected.name}`))
          .catch((error: unknown) => toast(messageOf(error)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h1 className="sr-only">Review queue</h1>
        <p className="text-xs text-grey-50">
          Keys: <span className="font-mono">J</span> next, <span className="font-mono">K</span>{" "}
          previous, <span className="font-mono">A</span> accept,{" "}
          <span className="font-mono">R</span> reject
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search files"
          placeholder="File name"
          className="max-w-52"
          value={text}
          onChange={(e) => filter(() => setText(e.target.value))}
        />
        <Select
          aria-label="Project"
          className="w-64"
          value={projectId}
          onValueChange={(v) => filter(() => setProject(v))}
          options={[
            { value: "all", label: "All projects" },
            ...(projects.data?.data ?? []).map((p) => ({ value: p.id, label: p.title })),
          ]}
        />
        {canEdit && (
          <Select
            aria-label="Staff"
            className="w-40"
            value={assigneeId}
            onValueChange={(v) => filter(() => setAssignee(v))}
            options={[
              { value: "all", label: "Anyone" },
              ...(people.data ?? []).map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        )}
        <Select
          aria-label="Order"
          className="w-40"
          value={order}
          onValueChange={(v) => filter(() => setOrder(v))}
          options={[
            { value: "desc", label: "Newest first" },
            { value: "asc", label: "Oldest first" },
          ]}
        />
      </div>

      {queryState(list) ??
        (!selected ? (
          <EmptyState message="No documents waiting for review." />
        ) : (
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 max-lg:grid-cols-1">
            <div>
              <ul className="rounded border border-grey-85">
                {rows.map((d, i) => (
                  <li key={d.id} className="border-b border-grey-85 last:border-b-0">
                    <button
                      type="button"
                      aria-current={d.id === selected.id ? "true" : undefined}
                      onClick={() => select(i)}
                      className={cn(
                        "w-full border-l-2 border-transparent px-3 py-2 text-left hover:bg-grey-95",
                        d.id === selected.id && "border-ink bg-grey-95",
                      )}
                    >
                      <p className="truncate font-semibold">{d.client}</p>
                      <p className="truncate font-mono text-xs">{d.name}</p>
                      <p className="truncate text-xs text-grey-50">
                        {d.project.title}, {showDate(d.at)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
              <Pagination
                page={page}
                pageSize={25}
                total={list.data!.meta.total}
                onPage={(p) => {
                  setPage(p);
                  select(0);
                }}
              />
            </div>
            <DocumentPanel
              key={selected.id}
              doc={selected}
              canEdit={canEdit}
              rejecting={rejecting}
              setRejecting={setRejecting}
            />
          </div>
        ))}
    </div>
  );
}
