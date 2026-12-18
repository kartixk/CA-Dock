"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog, Modal } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";
import { showDate, showDateTime } from "@/lib/work";

type LinkData = {
  link: { url: string; expiresAt: string; hasPin: boolean; maxFiles: number } | null;
  projects: { id: string; title: string; service: string; fy: string; enabled: boolean }[];
  events: { id: string; type: string; at: string; note: string | null }[];
  client: { name: string; email: string | null };
  firmName: string;
};

const EVENT: Record<string, string> = {
  OPENED: "Opened",
  FILE_RECEIVED: "File received",
  PIN_FAILED: "Wrong PIN",
  NOTE: "Note",
};

/**
 * S18. One link per client. Each service has a switch; the client sees, and can upload to,
 * only the services that are switched on. Opened from a project, that project starts on.
 */
export function LinkModal({
  clientId,
  startWith,
  open,
  onClose,
}: {
  clientId: string;
  startWith?: string;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      trigger={<span />}
      title="Upload link"
      open={open}
      onOpenChange={(next) => !next && onClose()}
    >
      <Manage clientId={clientId} startWith={startWith} />
    </Modal>
  );
}

function Switch({
  on,
  label,
  busy,
  onChange,
}: {
  on: boolean;
  label: string;
  busy: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-5 w-9 shrink-0 rounded border disabled:opacity-50",
        on ? "border-ink bg-ink" : "border-grey-50 bg-paper",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-3 rounded-sm transition-[left]",
          on ? "left-[18px] bg-paper" : "left-0.5 bg-grey-50",
        )}
      />
    </button>
  );
}

function Manage({ clientId, startWith }: { clientId: string; startWith?: string }) {
  const toast = useToast();
  const queries = useQueryClient();
  const url = `/clients/${clientId}/upload-link`;
  const key = ["client-link", clientId];
  const data = useQuery({ queryKey: key, queryFn: () => api<LinkData>(url) });
  const [expiryDays, setExpiry] = useState("30");
  const [pin, setPin] = useState("");
  const prefs = useQuery({
    queryKey: ["preferences"],
    queryFn: () => api<{ requirePin: boolean }>("/preferences"),
  });
  const needPin = prefs.data?.requirePin ?? false;
  const [maxFiles, setMaxFiles] = useState("100");
  const [subject, setSubject] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(run: () => Promise<unknown>, done?: string) {
    setError("");
    setBusy(true);
    try {
      await run();
      await queries.invalidateQueries({ queryKey: key });
      if (done) toast(done);
    } catch (err) {
      const fields = err instanceof ApiError ? Object.values(err.fields) : [];
      setError(fields[0] ?? messageOf(err));
    } finally {
      setBusy(false);
    }
  }
  const setProjects = (ids: string[]) => act(() => api(url, "PATCH", { projectIds: ids }));

  // First time there is no link: switch on the project we came from, or the newest one.
  const started = useRef(false);
  const fresh = data.isSuccess && !data.data.link && data.data.projects.length > 0;
  useEffect(() => {
    if (!fresh || started.current || !data.data) return;
    started.current = true;
    const first = data.data.projects.find((p) => p.id === startWith) ?? data.data.projects[0]!;
    void setProjects([first.id]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [fresh]);

  const waiting = queryState(data);
  if (waiting) return waiting;
  const { link, projects, events, client, firmName } = data.data!;
  if (!projects.length) return <p>Create a project for this client first.</p>;

  const on = projects.filter((p) => p.enabled);
  const toggle = (id: string, next: boolean) =>
    setProjects(
      next ? [...on.map((p) => p.id), id] : on.filter((p) => p.id !== id).map((p) => p.id),
    );
  const names = on.map((p) => `${p.service} ${p.fy}`).join(", ");
  const mailSubject = subject ?? `Documents needed from ${client.name}`;
  const mailMessage =
    message ??
    `Dear ${client.name},\n\nPlease upload your documents for ${names || "your work"} using the link below.\n\n${firmName}`;

  return (
    <Tabs defaultValue="share">
      <TabsList>
        <TabsTrigger value="share">Share</TabsTrigger>
        <TabsTrigger value="settings" disabled={!link}>
          Settings
        </TabsTrigger>
        <TabsTrigger value="activity">Activity ({events.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="share" className="flex flex-col gap-4">
        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <h3 className="font-semibold">Services</h3>
            <span className="font-mono text-xs text-grey-50">
              {on.length} of {projects.length} on
            </span>
          </div>
          <ul className="max-h-[216px] overflow-y-auto border border-grey-85">
            {projects.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 border-b border-grey-85 px-3 py-1.5 last:border-b-0"
              >
                <span className={cn("min-w-0 truncate", !p.enabled && "text-grey-50")}>
                  {p.service}
                  <span className="ml-2 font-mono text-xs text-grey-50">{p.fy}</span>
                </span>
                <Switch
                  on={p.enabled}
                  busy={busy}
                  label={`Upload link for ${p.service} ${p.fy}`}
                  onChange={(next) => void toggle(p.id, next)}
                />
              </li>
            ))}
          </ul>
        </section>

        {link ? (
          <section className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Input aria-label="Upload link" readOnly value={link.url} className="font-mono" />
              <Button
                variant="secondary"
                onClick={() =>
                  navigator.clipboard
                    .writeText(link.url)
                    .then(() => toast("Copied"))
                    .catch(() => toast("Could not copy. Select the link and copy it."))
                }
              >
                Copy
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                disabled={!client.email || busy}
                onClick={() =>
                  void act(
                    () =>
                      api(`${url}/send`, "POST", { subject: mailSubject, message: mailMessage }),
                    "Email sent",
                  )
                }
              >
                Send by email
              </Button>
              <a
                className={buttonVariants({ variant: "secondary" })}
                href={`https://wa.me/?text=${encodeURIComponent(`${mailMessage}\n\n${link.url}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                Send by WhatsApp
              </a>
              {!client.email && <span className="text-xs text-grey-50">No email on file.</span>}
            </div>
            <p className="text-xs text-grey-50">
              The client sees only the services switched on. No login needed. Valid until{" "}
              <span className="font-mono">{showDate(link.expiresAt)}</span>
              {link.hasPin ? ", PIN set" : ", no PIN"}, up to{" "}
              <span className="font-mono">{link.maxFiles}</span> files.
            </p>
          </section>
        ) : (
          <p className="text-grey-50">Switch on at least one service to get a link.</p>
        )}
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
      </TabsContent>

      <TabsContent value="settings" className="flex flex-col gap-4">
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">Email message</h3>
          <Field label="Subject">
            {(c) => (
              <Input {...c} value={mailSubject} onChange={(e) => setSubject(e.target.value)} />
            )}
          </Field>
          <Field label="Message">
            {(c) => (
              <Textarea
                {...c}
                rows={4}
                value={mailMessage}
                onChange={(e) => setMessage(e.target.value)}
              />
            )}
          </Field>
        </section>
        <section className="flex flex-col gap-2 border-t border-grey-85 pt-4">
          <h3 className="font-semibold">New link</h3>
          <p className="text-xs text-grey-50">
            Changing these makes a new link. The current link stops working.
          </p>
          <div className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
            <Field label="Expires in">
              {(c) => (
                <Select
                  {...c}
                  value={expiryDays}
                  onValueChange={setExpiry}
                  options={["7", "30", "90"].map((d) => ({ value: d, label: `${d} days` }))}
                />
              )}
            </Field>
            <Field
              label={needPin ? "PIN" : "PIN (optional)"}
              helper={needPin ? "Your firm requires a PIN on upload links." : undefined}
            >
              {(c) => (
                <Input
                  {...c}
                  inputMode="numeric"
                  maxLength={4}
                  className="font-mono"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                />
              )}
            </Field>
            <Field label="Max files">
              {(c) => (
                <Input
                  {...c}
                  inputMode="numeric"
                  className="font-mono"
                  value={maxFiles}
                  onChange={(e) => setMaxFiles(e.target.value.replace(/\D/g, ""))}
                />
              )}
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={busy || (needPin && pin.length !== 4)}
              onClick={() =>
                void act(
                  () =>
                    api(url, "POST", {
                      projectIds: on.map((p) => p.id),
                      expiryDays: Number(expiryDays),
                      pin,
                      maxFiles: Number(maxFiles),
                    }),
                  "New link made",
                )
              }
            >
              Make new link
            </Button>
            <ConfirmDialog
              trigger={<Button variant="ghost">Revoke link</Button>}
              title="Revoke this link?"
              description="The client will not be able to open it."
              confirmLabel="Revoke"
              onConfirm={() => void act(() => api(url, "DELETE"), "Link revoked")}
            />
          </div>
        </section>
      </TabsContent>

      <TabsContent value="activity">
        {events.length === 0 && <p className="text-grey-50">Not opened yet.</p>}
        <ul className="max-h-[320px] overflow-y-auto">
          {events.map((e) => (
            <li key={e.id} className="border-b border-grey-85 py-1.5 text-sm">
              <span className="font-mono text-xs">{showDateTime(e.at)}</span> {EVENT[e.type]}
              {e.note && `: ${e.note}`}
            </li>
          ))}
        </ul>
      </TabsContent>
    </Tabs>
  );
}
