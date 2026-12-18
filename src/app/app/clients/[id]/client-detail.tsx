"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ClientForm, type EditableClient } from "@/components/clients/client-form";
import { queryState } from "@/components/data/query-state";
import { LinkModal } from "@/components/projects/link-modal";
import { ProjectTable } from "@/components/projects/project-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { api, apiList, messageOf, params } from "@/lib/api";
import { useDebounced } from "@/lib/query";
import { DetailSkeleton } from "@/components/ui/skeletons";
import { useMe } from "@/lib/me";
import { CLIENT_TYPES, showDate, type Project } from "@/lib/work";

type Client = EditableClient & {
  manager: { id: string; name: string } | null;
  keyDates: { projectId: string; title: string; dueDate: string }[];
};

export function ClientDetail({ id }: { id: string }) {
  const { role } = useMe();
  const canEdit = role !== "STAFF";
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [pan, setPan] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const client = useQuery({
    queryKey: ["client", id],
    queryFn: () => api<Client>(`/clients/${id}`),
  });

  const waiting = queryState(client, <DetailSkeleton />);
  if (waiting) return waiting;
  const c = client.data!;

  async function reveal() {
    try {
      setPan((await api<{ pan: string }>(`/clients/${id}/reveal-pan`, "POST")).pan);
    } catch (error) {
      toast(messageOf(error));
    }
  }

  async function revealAadhaar() {
    try {
      setAadhaar((await api<{ aadhaar: string }>(`/clients/${id}/reveal-aadhaar`, "POST")).aadhaar);
    } catch (error) {
      toast(messageOf(error));
    }
  }

  const detail = (label: string, value: React.ReactNode, mono = false) => (
    <div>
      <dt className="text-xs text-grey-50">{label}</dt>
      <dd className={mono ? "font-mono" : undefined}>{value || "-"}</dd>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-title">{c.name}</h1>
        <Badge>{CLIENT_TYPES[c.type]}</Badge>
        <Badge>{c.status}</Badge>
        {canEdit && (
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button onClick={() => router.push(`/app/projects/new?clientId=${id}`)}>
              New project
            </Button>
            <Button variant="secondary" onClick={() => setLinking(true)}>
              Send upload link
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,3fr)] gap-6 max-lg:grid-cols-1">
        <Tabs defaultValue="projects">
          <TabsList>
            <TabsTrigger value="projects">Projects</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
          </TabsList>
          <TabsContent value="projects">
            <Projects clientId={id} />
          </TabsContent>
          <TabsContent value="documents">
            <Documents clientId={id} />
          </TabsContent>
          <TabsContent value="notes">
            <Notes clientId={id} />
          </TabsContent>
          <TabsContent value="invoices">
            <EmptyState message="Invoices are built in Phase 9." />
          </TabsContent>
        </Tabs>

        <aside className="flex flex-col gap-4">
          <section className="rounded border border-grey-85 p-4">
            <h2 className="mb-2 font-semibold">Details</h2>
            <dl className="flex flex-col gap-2">
              {detail(
                "PAN",
                <>
                  {pan || c.pan}
                  {canEdit && c.pan && !pan && (
                    <Button variant="ghost" className="ml-2 h-auto px-0 underline" onClick={reveal}>
                      Show
                    </Button>
                  )}
                </>,
                true,
              )}
              {c.aadhaar &&
                detail(
                  "Aadhaar",
                  <>
                    {aadhaar || c.aadhaar}
                    {canEdit && !aadhaar && (
                      <Button
                        variant="ghost"
                        className="ml-2 h-auto px-0 underline"
                        onClick={revealAadhaar}
                      >
                        Show
                      </Button>
                    )}
                  </>,
                  true,
                )}
              {detail("GSTIN", c.gstin, true)}
              {detail("TAN", c.tan, true)}
              {c.cin && detail("CIN", c.cin, true)}
              {detail(
                c.type === "INDIVIDUAL" || c.type === "PROPRIETOR"
                  ? "Date of birth"
                  : "Date of incorporation",
                c.dateOfBirth ? showDate(c.dateOfBirth) : "",
                true,
              )}
              {detail("Contact person", c.contactPerson)}
              {detail("Email", c.email)}
              {detail("Phone", c.phone, true)}
              {detail("Alternate phone", c.altPhone, true)}
              {detail(
                "Address",
                [c.address, [c.city, c.pincode].filter(Boolean).join(" "), c.state]
                  .filter(Boolean)
                  .join(", "),
              )}
              {detail("Manager", c.manager?.name)}
              {c.notes && detail("Notes", <span className="whitespace-pre-wrap">{c.notes}</span>)}
            </dl>
          </section>
          <section className="rounded border border-grey-85 p-4">
            <h2 className="mb-2 font-semibold">Key dates</h2>
            {c.keyDates.length === 0 && <p className="text-grey-50">No upcoming due dates.</p>}
            <ul className="flex flex-col gap-2">
              {c.keyDates.map((d) => (
                <li key={d.projectId}>
                  <span className="font-mono">{showDate(d.dueDate)}</span>{" "}
                  <Link href={`/app/projects/${d.projectId}`} className="hover:underline">
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <ClientForm client={c} open={editing} onClose={() => setEditing(false)} />
      <LinkModal clientId={id} open={linking} onClose={() => setLinking(false)} />
    </div>
  );
}

function Projects({ clientId }: { clientId: string }) {
  const list = useQuery({
    queryKey: ["projects", "client", clientId],
    queryFn: () => apiList<Project>(`/projects${params({ clientId, pageSize: 100 })}`),
  });
  return (
    queryState(list) ??
    (list.data!.data.length === 0 ? (
      <EmptyState message="No projects for this client yet." />
    ) : (
      <ProjectTable projects={list.data!.data} hideClient />
    ))
  );
}

type Doc = { id: string; name: string; project: string; fy: string; status: string; at: string };

function Documents({ clientId }: { clientId: string }) {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const docs = useQuery({
    queryKey: ["client-documents", clientId, q],
    queryFn: () => api<Doc[]>(`/clients/${clientId}/documents${params({ q })}`),
  });
  const years = [...new Set((docs.data ?? []).map((d) => d.fy))].sort().reverse();
  return (
    <div className="flex flex-col gap-3">
      <Input
        aria-label="Search documents"
        placeholder="File name"
        className="max-w-xs"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {queryState(docs) ?? (years.length === 0 && <EmptyState message="No documents." />)}
      {years.map((fy) => (
        <section key={fy}>
          <h3 className="mb-2 font-mono text-sm">FY {fy}</h3>
          <Table>
            <thead>
              <tr>
                <Th>File</Th>
                <Th>Project</Th>
                <Th>Date</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {docs
                .data!.filter((d) => d.fy === fy)
                .map((d) => (
                  <Tr key={d.id}>
                    <Td mono>{d.name}</Td>
                    <Td>{d.project}</Td>
                    <Td mono>{showDate(d.at)}</Td>
                    <Td>
                      <Badge>{d.status}</Badge>
                    </Td>
                  </Tr>
                ))}
            </tbody>
          </Table>
        </section>
      ))}
    </div>
  );
}

type Note = { id: string; body: string; author: string; at: string };

function Notes({ clientId }: { clientId: string }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const notes = useQuery({
    queryKey: ["notes", clientId],
    queryFn: () => api<Note[]>(`/clients/${clientId}/notes`),
  });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/clients/${clientId}/notes`, "POST", { body });
      setBody("");
      await queries.invalidateQueries({ queryKey: ["notes", clientId] });
    } catch (error) {
      toast(messageOf(error));
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={add} className="flex flex-col items-start gap-2">
        <Textarea aria-label="New note" value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit" disabled={busy || !body.trim()}>
          Add note
        </Button>
      </form>
      {queryState(notes) ??
        (notes.data!.length === 0 ? (
          <EmptyState message="No notes yet." />
        ) : (
          <ul className="flex flex-col">
            {notes.data!.map((n) => (
              <li key={n.id} className="border-b border-grey-85 py-2">
                <p className="text-xs text-grey-50">
                  {n.author}, <span className="font-mono">{showDate(n.at)}</span>
                </p>
                <p className="whitespace-pre-wrap">{n.body}</p>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
