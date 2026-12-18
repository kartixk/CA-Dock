"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/lib/me";
import { useForm, useWatch } from "react-hook-form";
import {
  ClientFields,
  clientDefaults,
  showClientError,
  type ClientValues,
} from "@/components/clients/client-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, apiList, messageOf, params } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useDebounced } from "@/lib/query";
import { ACCEPT, uploadFile } from "@/lib/upload";
import { currentFy, financialYears, type Person } from "@/lib/work";

type Template = { key: string; name: string; fy: string; statutoryDue: string | null };
type Preview = {
  verified: boolean;
  nodes: { key: string; label: string; type: string; stage?: string }[];
};
type Client = { id: string; name: string };
type Staged = { id: number; file: File; serviceKey: string };

const STAGES: Record<string, string> = {
  COLLECT: "Collect documents",
  PREPARE: "Prepare",
  REVIEW: "Review",
  FILE: "File",
  CLOSE: "Close",
};

let nextFile = 0;
const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1048576).toFixed(1)} MB`;

function Section({
  number,
  title,
  hint,
  children,
}: {
  number: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded border border-grey-85">
      <header className="flex items-baseline gap-3 border-b border-grey-85 bg-grey-95 px-4 py-3">
        <span className="font-mono text-grey-50">{number}</span>
        <h2 className="font-semibold">{title}</h2>
        {hint && <span className="text-grey-50 max-sm:hidden">{hint}</span>}
      </header>
      <div className="flex flex-col gap-4 p-4">{children}</div>
    </section>
  );
}

/** S16. One screen for the client, the services and the documents they already have. */
export function NewProjectForm() {
  const router = useRouter();
  const toast = useToast();
  const queries = useQueryClient();
  const presetId = useSearchParams().get("clientId") ?? undefined;

  const [mode, setMode] = useState<"existing" | "new">("new");
  const [picked, setPicked] = useState<Client>();
  const [search, setSearch] = useState("");
  const [serviceKeys, setServiceKeys] = useState<string[]>([]);
  const [fy, setFy] = useState(currentFy);
  const [typedTitle, setTypedTitle] = useState<string>();
  const [typedDue, setTypedDue] = useState<string>();
  const [managerId, setManagerId] = useState("");
  const [fees, setFees] = useState<Record<string, string>>({});
  const isAdmin = useMe().role === "ADMIN";
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [files, setFiles] = useState<Staged[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [existingId, setExistingId] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  // Kept between attempts, so a retry does not add the same client or service twice.
  const [madeClient, setMadeClient] = useState<Client>();
  const [madeProjects, setMadeProjects] = useState<Record<string, string>>({});
  const [failedFiles, setFailedFiles] = useState<Staged[]>([]);
  const q = useDebounced(search);

  const clientForm = useForm<ClientValues>({ defaultValues: clientDefaults() });

  const preset = useQuery({
    queryKey: ["client", presetId],
    queryFn: () => api<Client>(`/clients/${presetId}`),
    enabled: Boolean(presetId),
  });
  const client = madeClient ?? picked ?? (presetId ? preset.data : undefined);
  const matches = useQuery({
    queryKey: ["client-search", q],
    queryFn: () => apiList<Client>(`/clients${params({ q, pageSize: 6 })}`),
    enabled: mode === "existing" && !client,
  });
  const templates = useQuery({
    queryKey: ["templates"],
    queryFn: () => api<Template[]>("/templates"),
  });
  const people = useQuery({
    queryKey: ["people"],
    queryFn: () => api<Person[]>("/users/options"),
  });
  const serviceKey = serviceKeys.length === 1 ? serviceKeys[0]! : "";
  const preview = useQuery({
    queryKey: ["template", serviceKey, fy],
    queryFn: () => api<Preview>(`/templates/${serviceKey}${params({ fy })}`),
    enabled: Boolean(serviceKey),
  });

  const nameOf = (key: string) => templates.data?.find((t) => t.key === key)?.name ?? key;
  const template = templates.data?.find((t) => t.key === serviceKey);
  const watchedName = useWatch({ control: clientForm.control, name: "name" });
  const clientName = client?.name ?? watchedName;
  const dueFor = (t?: Template) => (t?.fy === fy ? (t.statutoryDue ?? "") : "");
  const titleFor = (t?: Template) => (t ? `${t.name} FY ${fy}, ${clientName}` : "");
  const title = typedTitle ?? titleFor(template);
  const dueDate = typedDue ?? dueFor(template);
  const managers = (people.data ?? []).filter((p) => p.role !== "STAFF");
  const staff = (people.data ?? []).filter((p) => p.role === "STAFF");
  const single = serviceKeys.length <= 1;

  function toggleService(key: string, on: boolean) {
    setServiceKeys((keys) => (on ? [...keys, key] : keys.filter((k) => k !== key)));
    if (!on) {
      // A file waiting for a service that is no longer ticked moves to the first one left.
      setFiles((list) => list.map((f) => (f.serviceKey === key ? { ...f, serviceKey: "" } : f)));
    }
  }
  const targetOf = (f: Staged) =>
    serviceKeys.includes(f.serviceKey) ? f.serviceKey : (serviceKeys[0] ?? "");

  async function ensureClient(): Promise<Client | undefined> {
    if (client) return client;
    let result: Client | undefined;
    await clientForm.handleSubmit(async ({ pan, ...values }) => {
      try {
        const { status: _unused, ...fields } = values;
        void _unused;
        const { id } = await api<{ id: string }>("/clients", "POST", {
          ...fields,
          pan,
          // The project's manager looks after the client too; it can be changed on the client later.
          assignedManagerId: managerId,
        });
        result = { id, name: fields.name };
        setMadeClient(result);
      } catch (error) {
        setExistingId(showClientError(clientForm, error));
      }
    })();
    return result;
  }

  async function uploadAll(list: Staged[], ids: Record<string, string>) {
    const failed: Staged[] = [];
    for (const [i, item] of list.entries()) {
      setStatus(`Uploading file ${i + 1} of ${list.length}`);
      const projectId = ids[targetOf(item)];
      try {
        await uploadFile(item.file, {
          onProgress: () => undefined,
          sign: (info) => api("/documents/sign", "POST", { ...info, projectId, nodeKey: null }),
          complete: (ticket) => api("/documents/complete", "POST", { ticket }),
        });
      } catch {
        failed.push(item);
      }
    }
    return failed;
  }

  /** The fee typed for a service, in rupees; empty when none. */
  const feeOf = (key: string) => {
    const typed = (fees[key] ?? "").replace(/[,\s]/g, "");
    return typed === "" ? "" : Number(typed);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setExistingId("");
    const badFee = serviceKeys.find((k) => feeOf(k) !== "" && !Number.isFinite(feeOf(k)));
    if (badFee) {
      setErrors({ serviceKey: `Enter the fee for ${nameOf(badFee)} as a number` });
      return;
    }
    if (serviceKeys.length === 0) {
      setErrors({ serviceKey: "Choose at least one service" });
      return;
    }
    if (mode === "existing" && !client) {
      setErrors({ clientId: "Choose a client" });
      return;
    }
    setBusy(true);
    try {
      setStatus("Saving the client");
      const owner = await ensureClient();
      if (!owner) {
        setErrors({ root: "Check the client details above." });
        return;
      }
      const ids = { ...madeProjects };
      for (const key of serviceKeys) {
        if (ids[key]) continue;
        setStatus(`Creating ${nameOf(key)}`);
        const t = templates.data?.find((x) => x.key === key);
        const { id } = await api<{ id: string }>("/projects", "POST", {
          clientId: owner.id,
          serviceKey: key,
          fy,
          title: single ? title : `${t?.name ?? key} FY ${fy}, ${owner.name}`,
          dueDate: single ? dueDate : dueFor(t),
          managerId,
          staffIds,
          fee: isAdmin ? feeOf(key) : "",
        });
        ids[key] = id;
        setMadeProjects({ ...ids });
      }
      const failed = await uploadAll(files, ids);
      await queries.invalidateQueries();
      if (failed.length > 0) {
        setFailedFiles(failed);
        setErrors({ root: `${failed.length} file(s) did not upload. The project is created.` });
        return;
      }
      toast(
        serviceKeys.length === 1 ? "Project created" : `${serviceKeys.length} projects created`,
      );
      router.push(
        serviceKeys.length === 1
          ? (`/app/projects/${ids[serviceKeys[0]!]}` as never)
          : (`/app/clients/${owner.id}` as never),
      );
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      setErrors({ ...fields, root: messageOf(error) });
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  const created = Object.keys(madeProjects).length;

  return (
    <form onSubmit={submit} noValidate className="mx-auto flex w-full max-w-[880px] flex-col gap-4">
      <div>
        <Link
          href="/app/projects"
          className="mb-2 inline-flex items-center gap-1 text-grey-50 hover:underline"
        >
          <ArrowLeft size={16} /> Projects
        </Link>
        <h1 className="text-title">New project</h1>
      </div>

      <Section number="1" title="Client" hint="Who is this work for?">
        {client ? (
          <div className="flex items-center gap-3">
            <div>
              <p className="font-semibold">{client.name}</p>
              <p className="text-xs text-grey-50">
                {madeClient ? "Saved just now" : "Existing client"}
              </p>
            </div>
            {!presetId && !madeClient && (
              <Button
                variant="ghost"
                className="h-auto underline"
                onClick={() => setPicked(undefined)}
              >
                Change
              </Button>
            )}
          </div>
        ) : (
          <>
            <div role="tablist" className="flex gap-4 border-b border-grey-85">
              {(["existing", "new"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "h-9 border-b-2 border-transparent",
                    mode === m ? "border-ink font-semibold" : "text-grey-50",
                  )}
                >
                  {m === "existing" ? "Existing client" : "New client"}
                </button>
              ))}
            </div>
            {mode === "existing" ? (
              <Field label="Search by name, phone or PAN" error={errors.clientId}>
                {(c) => (
                  <>
                    <Input
                      {...c}
                      placeholder="Type to search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <ul className="rounded border border-grey-85">
                      {matches.data?.data.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            className="h-9 w-full px-2 text-left hover:bg-grey-95"
                            onClick={() => setPicked(m)}
                          >
                            {m.name}
                          </button>
                        </li>
                      ))}
                      {matches.data?.data.length === 0 && (
                        <li className="flex items-center gap-2 px-2 py-2 text-grey-50">
                          No client found.
                          <Button
                            variant="ghost"
                            className="h-auto underline"
                            onClick={() => setMode("new")}
                          >
                            Add as a new client
                          </Button>
                        </li>
                      )}
                    </ul>
                  </>
                )}
              </Field>
            ) : (
              <>
                <ClientFields form={clientForm} withNotes={false} withManager={false} />
                {clientForm.formState.errors.root && (
                  <p role="alert" className="text-error">
                    {clientForm.formState.errors.root.message}{" "}
                    {existingId && (
                      <Button
                        variant="ghost"
                        className="h-auto underline"
                        onClick={async () => {
                          const found = await api<Client>(`/clients/${existingId}`);
                          setPicked(found);
                          setMode("existing");
                          setExistingId("");
                        }}
                      >
                        Use that client
                      </Button>
                    )}
                  </p>
                )}
              </>
            )}
          </>
        )}
      </Section>

      <Section number="2" title="Services" hint="Each service you tick becomes its own project">
        <fieldset>
          <legend className="mb-1 text-sm">Tick one or more</legend>
          <div className="grid grid-cols-2 gap-2 max-sm:grid-cols-1">
            {(templates.data ?? []).map((t) => {
              const done = Boolean(madeProjects[t.key]);
              return (
                <div key={t.key} className="rounded border border-grey-85 px-2 py-2">
                  <label className="flex items-center gap-2">
                    <Checkbox
                      checked={serviceKeys.includes(t.key)}
                      disabled={done}
                      onCheckedChange={(on) => toggleService(t.key, Boolean(on))}
                    />
                    {t.name}
                    {done && <span className="ml-auto text-xs text-grey-50">Created</span>}
                  </label>
                  {isAdmin && serviceKeys.includes(t.key) && !done && (
                    <Input
                      aria-label={`Fee for ${t.name} in rupees`}
                      placeholder="Fee in INR (optional)"
                      inputMode="decimal"
                      className="mt-2 font-mono"
                      value={fees[t.key] ?? ""}
                      onChange={(e) => setFees({ ...fees, [t.key]: e.target.value })}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {errors.serviceKey && (
            <p role="alert" className="mt-1 text-error">
              {errors.serviceKey}
            </p>
          )}
        </fieldset>
        <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
          <Field label="Financial year" error={errors.fy}>
            {(c) => (
              <Select
                {...c}
                value={fy}
                onValueChange={setFy}
                options={financialYears().map((y) => ({ value: y, label: y }))}
              />
            )}
          </Field>
          <Field label="Manager" error={errors.managerId}>
            {(c) => (
              <Select
                {...c}
                value={managerId || "none"}
                onValueChange={(v) => setManagerId(v === "none" ? "" : v)}
                options={[
                  { value: "none", label: "None" },
                  ...managers.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            )}
          </Field>
        </div>
        {serviceKeys.length === 1 && (
          <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
            <Field label="Title" error={errors.title}>
              {(c) => (
                <Input {...c} value={title} onChange={(e) => setTypedTitle(e.target.value)} />
              )}
            </Field>
            <Field label="Due date" error={errors.dueDate}>
              {(c) => (
                <Input
                  {...c}
                  type="date"
                  className="font-mono"
                  value={dueDate}
                  onChange={(e) => setTypedDue(e.target.value)}
                />
              )}
            </Field>
          </div>
        )}
        {serviceKeys.length > 1 && (
          <p className="text-grey-50">
            {serviceKeys.length} projects will be created, each with its own title and the standard
            due date. Change them later from each project.
          </p>
        )}
        <fieldset>
          <legend className="mb-1 text-sm">Staff</legend>
          <div className="flex flex-wrap gap-3">
            {staff.map((p) => (
              <label key={p.id} className="flex items-center gap-2">
                <Checkbox
                  checked={staffIds.includes(p.id)}
                  onCheckedChange={(on) =>
                    setStaffIds((ids) => (on ? [...ids, p.id] : ids.filter((i) => i !== p.id)))
                  }
                />
                {p.name}
              </label>
            ))}
            {people.data && staff.length === 0 && (
              <span className="text-grey-50">No staff yet.</span>
            )}
          </div>
        </fieldset>
        {preview.data && (
          <div className="rounded border border-grey-85 p-3">
            <h3 className="mb-1 font-semibold">Checklist</h3>
            {!preview.data.verified && (
              <p className="mb-2 text-xs text-grey-50">Sample list, not yet verified by a CA.</p>
            )}
            {Object.entries(STAGES).map(([stage, label]) => {
              const nodes = preview.data!.nodes.filter((n) => n.stage === stage);
              return (
                nodes.length > 0 && (
                  <p key={stage} className="mb-1">
                    <span className="text-grey-50">{label}: </span>
                    {nodes.map((n) => n.label).join(", ")}
                  </p>
                )
              );
            })}
          </div>
        )}
      </Section>

      <Section
        number="3"
        title="Documents the client already has"
        hint="Optional. Earlier returns, bank statements, notices"
      >
        <label
          className={cn(
            "flex cursor-pointer flex-col items-start gap-1 rounded border border-dashed border-ink p-3",
          )}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
        >
          <span className="font-semibold">Choose files, or drop them here</span>
          <span className="text-xs text-grey-50">
            PDF, JPG, PNG, XLSX, DOCX or ZIP, up to 25 MB each
          </span>
          <input
            type="file"
            multiple
            accept={ACCEPT}
            className="sr-only"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {files.length > 0 && (
          <ul className="rounded border border-grey-85">
            {files.map((f) => (
              <li
                key={f.id}
                className="flex items-center gap-3 border-b border-grey-85 px-3 py-2 last:border-b-0 max-sm:flex-wrap"
              >
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{f.file.name}</span>
                <span className="font-mono text-xs text-grey-50">{size(f.file.size)}</span>
                <Select
                  aria-label={`Add ${f.file.name} to`}
                  className="w-52"
                  value={targetOf(f) || "none"}
                  onValueChange={(v) =>
                    setFiles((list) =>
                      list.map((x) => (x.id === f.id ? { ...x, serviceKey: v } : x)),
                    )
                  }
                  options={
                    serviceKeys.length === 0
                      ? [{ value: "none", label: "Tick a service first" }]
                      : serviceKeys.map((k) => ({ value: k, label: nameOf(k) }))
                  }
                />
                <Button
                  variant="ghost"
                  aria-label={`Remove ${f.file.name}`}
                  className="h-8 px-2"
                  onClick={() => setFiles((list) => list.filter((x) => x.id !== f.id))}
                >
                  <X size={16} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {errors.root && (
        <p role="alert" className="text-error">
          {errors.root}
        </p>
      )}
      <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-grey-85 bg-paper py-3">
        {status && <span className="mr-auto text-grey-50">{status}...</span>}
        {created > 0 && failedFiles.length > 0 && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const failed = await uploadAll(failedFiles, madeProjects);
              setFailedFiles(failed);
              setBusy(false);
              if (failed.length === 0) router.push("/app/projects");
            }}
          >
            Retry upload
          </Button>
        )}
        <Link href="/app/projects" className="underline">
          Cancel
        </Link>
        <Button type="submit" disabled={busy}>
          {busy
            ? "Creating..."
            : serviceKeys.length > 1
              ? `Create ${serviceKeys.length} projects`
              : "Create project"}
        </Button>
      </div>
    </form>
  );

  function addFiles(list: FileList | null) {
    const added = Array.from(list ?? []).map((file) => ({
      id: nextFile++,
      file,
      serviceKey: serviceKeys[0] ?? "",
    }));
    setFiles((current) => [...current, ...added]);
  }
}
