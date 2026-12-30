"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/query";

type Results = {
  clients: { id: string; name: string; phone: string | null }[];
  projects: { id: string; title: string; clientName: string }[];
  documents: { id: string; name: string; projectId: string; projectTitle: string }[];
  tasks: { id: string; title: string; status: string }[];
};
type Hit = { key: string; group: string; label: string; note?: string; href: string };

/** S23. Press / to focus; arrows move, Enter opens, Escape closes. */
export function GlobalSearch() {
  const router = useRouter();
  const box = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = useDebounced(text.trim());
  const found = useQuery({
    queryKey: ["search", q],
    queryFn: () => api<Results>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= 2,
  });

  const hits = useMemo<Hit[]>(() => {
    const d = found.data;
    if (!d) return [];
    return [
      ...d.clients.map((c) => ({
        key: `c${c.id}`,
        group: "Clients",
        label: c.name,
        note: c.phone ?? undefined,
        href: `/app/clients/${c.id}`,
      })),
      ...d.projects.map((p) => ({
        key: `p${p.id}`,
        group: "Projects",
        label: p.title,
        href: `/app/projects/${p.id}`,
      })),
      ...d.documents.map((x) => ({
        key: `d${x.id}`,
        group: "Documents",
        label: x.name,
        note: x.projectTitle,
        href: `/app/projects/${x.projectId}`,
      })),
      ...d.tasks.map((t) => ({
        key: `t${t.id}`,
        group: "Tasks",
        label: t.title,
        href: `/app/tasks?open=${t.id}`,
      })),
    ];
  }, [found.data]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      e.preventDefault();
      box.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(hit: Hit) {
    setOpen(false);
    setText("");
    box.current?.blur();
    router.push(hit.href as never);
  }
  const showPanel = open && q.length >= 2;

  return (
    <div className="relative w-full max-w-md">
      <Search
        aria-hidden
        size={16}
        strokeWidth={1.5}
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-grey-50"
      />
      {!text && !open && (
        <kbd
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-grey-85 px-1.5 font-mono text-[11px] leading-4 text-grey-50 max-sm:hidden"
        >
          /
        </kbd>
      )}
      <Input
        ref={box}
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="global-search-results"
        aria-label="Search"
        aria-keyshortcuts="/"
        placeholder="Search clients, PAN, projects..."
        className="h-8 pr-8 pl-8 [&::-webkit-search-cancel-button]:appearance-none"
        value={text}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            box.current?.blur();
          } else if (e.key === "ArrowDown" && hits.length) {
            e.preventDefault();
            setActive((a) => (a + 1) % hits.length);
          } else if (e.key === "ArrowUp" && hits.length) {
            e.preventDefault();
            setActive((a) => (a - 1 + hits.length) % hits.length);
          } else if (e.key === "Enter" && hits[active]) {
            e.preventDefault();
            go(hits[active]!);
          }
        }}
      />
      {showPanel && (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute top-full left-0 z-50 mt-1 max-h-[70vh] w-full overflow-y-auto border border-ink bg-paper shadow-line"
        >
          {found.isLoading && <p className="px-3 py-2 text-grey-50">Searching</p>}
          {found.error && <p className="px-3 py-2 text-error">Could not search. Try again.</p>}
          {found.data && hits.length === 0 && (
            <p className="px-3 py-2 text-grey-50">Nothing found for “{q}”.</p>
          )}
          {["Clients", "Projects", "Documents", "Tasks"].map((group) => {
            const list = hits.filter((h) => h.group === group);
            if (!list.length) return null;
            return (
              <div key={group}>
                <p className="border-b border-grey-85 bg-grey-95 px-3 py-1 text-label font-semibold tracking-wider text-grey-50 uppercase">
                  {group}
                </p>
                {list.map((h) => {
                  const i = hits.indexOf(h);
                  return (
                    <button
                      key={h.key}
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      onMouseEnter={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(h)}
                      className={`flex w-full items-baseline justify-between gap-3 px-3 py-1.5 text-left ${i === active ? "bg-grey-95" : ""}`}
                    >
                      <span className="truncate">{h.label}</span>
                      {h.note && <span className="truncate text-xs text-grey-50">{h.note}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
