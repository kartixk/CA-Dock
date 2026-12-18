"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText, Lock, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Uploader } from "@/components/data/uploader";
import { Badge, StatusSquare } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";
import { uploadFile } from "@/lib/upload";
import { showDate } from "@/lib/work";

type Item = {
  key: string | null;
  label: string;
  hint: string;
  status: "NOT_UPLOADED" | "UPLOADED" | "ACCEPTED" | "REJECTED";
  reason: string | null;
  files: { id: string; name: string; canDelete: boolean }[];
};
type Service = {
  projectId: string;
  service: string;
  fy: string;
  dueDate: string | null;
  items: Item[];
  other: Item;
};
type Data = { firmName: string; clientName: string; services: Service[] };

const STATUS = {
  NOT_UPLOADED: "Not uploaded",
  UPLOADED: "Uploaded",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};

const Shell = ({ children, center }: { children: React.ReactNode; center?: boolean }) => (
  <main
    className={cn(
      "mx-auto flex w-full max-w-[480px] flex-col gap-4 p-4 pt-10 max-sm:pt-4",
      center && "min-h-dvh justify-center pt-4",
    )}
  >
    {children}
    <footer
      className={cn("border-t border-grey-85 pt-3 text-xs text-grey-50", center && "text-center")}
    >
      Secured by CAdock
    </footer>
  </main>
);

/** S24. No login: the link, and the PIN if the firm set one, are the permission. */
export function UploadPage({ token }: { token: string }) {
  const base = `/public/upload/${encodeURIComponent(token)}`;
  const [pass, setPass] = useState("");
  const headers = { "X-Upload-Pass": pass };
  const page = useQuery({
    queryKey: ["upload", pass],
    queryFn: () => api<Data>(base, "GET", undefined, headers),
  });

  if (page.error instanceof ApiError && page.error.code === "PIN_REQUIRED") {
    return (
      <Shell center>
        <PinGate base={base} onPass={setPass} />
      </Shell>
    );
  }
  if (!page.data) {
    const gone = page.error instanceof ApiError && page.error.code === "LINK_INACTIVE";
    return (
      <Shell>
        {page.error ? (
          <ErrorState
            message={messageOf(page.error)}
            onRetry={gone ? undefined : () => void page.refetch()}
          />
        ) : (
          <LoadingState />
        )}
      </Shell>
    );
  }

  const d = page.data;
  const refresh = () => void page.refetch();
  const many = d.services.length > 1;
  const first = d.services[0];

  return (
    <Shell>
      <header className="flex flex-col gap-2 border-b border-grey-85 pb-4">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-title">
            {many ? `Documents for ${d.clientName}` : `Documents for ${first!.service}`}
          </h1>
          {!many && first?.dueDate && (
            <Badge className="shrink-0 border-grey-85 font-mono text-grey-20">
              Due {showDate(first.dueDate)}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-grey-50">
          {!many && (
            <>
              <span className="font-mono text-ink">FY {first!.fy}</span>
              <span aria-hidden>·</span>
              <span>For {d.clientName}</span>
            </>
          )}
          {many && <span>Requested by {d.firmName}</span>}
        </div>
      </header>

      {d.services.map((svc) => (
        <ServiceBlock
          key={svc.projectId}
          svc={svc}
          many={many}
          base={base}
          headers={headers}
          refresh={refresh}
        />
      ))}

      <NoteBox base={base} headers={headers} />
    </Shell>
  );
}

function ItemStatus({ item }: { item: Item }) {
  if (item.key === null && item.files.length === 0) return null;
  if (item.status === "ACCEPTED") {
    return <StatusSquare state="full" label={STATUS.ACCEPTED} />;
  }
  if (item.status === "UPLOADED") {
    return <StatusSquare state="half" label={STATUS.UPLOADED} />;
  }
  if (item.status === "REJECTED") {
    return <Badge className="border-error text-error">{STATUS.REJECTED}</Badge>;
  }
  return <span className="text-xs text-grey-50">{STATUS.NOT_UPLOADED}</span>;
}

function ServiceBlock({
  svc,
  many,
  base,
  headers,
  refresh,
}: {
  svc: Service;
  many: boolean;
  base: string;
  headers: Record<string, string>;
  refresh: () => void;
}) {
  const total = svc.items.length;
  const received = svc.items.filter(
    (i) => i.status === "UPLOADED" || i.status === "ACCEPTED",
  ).length;
  const pct = total ? Math.round((received / total) * 100) : 0;

  return (
    <section className="flex flex-col gap-4">
      {many && (
        <div className="flex items-baseline justify-between gap-2 pt-2">
          <h2 className="text-md font-semibold">
            {svc.service} <span className="font-mono text-sm text-grey-50">FY {svc.fy}</span>
          </h2>
          {svc.dueDate && (
            <Badge className="border-grey-85 font-mono text-grey-20">
              Due {showDate(svc.dueDate)}
            </Badge>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2 rounded border border-grey-85 bg-grey-95 p-3.5">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span>
            <span className="font-mono font-semibold">{received}</span> of{" "}
            <span className="font-mono font-semibold">{total}</span> documents received
          </span>
          <span className="font-mono text-xs text-grey-50">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Documents received"
          aria-valuenow={received}
          aria-valuemax={total}
          className="h-1.5 w-full overflow-hidden rounded bg-grey-85"
        >
          <div className="h-full bg-ink transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ul className="flex flex-col divide-y divide-grey-85 rounded border border-grey-85 bg-paper">
        {[...svc.items, svc.other].map((item) => (
          <li key={item.key ?? "other"} className="flex flex-col gap-3 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-ink">
                    {item.label}
                    {item.key !== null && (
                      <span aria-hidden className="ml-0.5 text-error" title="Required">
                        *
                      </span>
                    )}
                  </h3>
                  <ItemStatus item={item} />
                </div>
                {item.hint && <p className="text-sm text-grey-50">{item.hint}</p>}
              </div>

              <div className="shrink-0">
                <Uploader
                  label={item.files.length > 0 ? "Add file" : "Upload"}
                  ariaLabel={`Upload ${item.key ? item.label : "other file"}`}
                  icon={<Upload size={14} strokeWidth={1.5} />}
                  align="end"
                  onDone={refresh}
                  upload={(file, onProgress) =>
                    uploadFile(file, {
                      onProgress,
                      sign: (info) =>
                        api(
                          `${base}/sign`,
                          "POST",
                          { ...info, nodeKey: item.key, projectId: svc.projectId },
                          headers,
                        ),
                      complete: (ticket) =>
                        api(
                          `${base}/complete`,
                          "POST",
                          { ticket, projectId: svc.projectId },
                          headers,
                        ),
                    })
                  }
                />
              </div>
            </div>

            {item.status === "REJECTED" && item.reason && (
              <p className="rounded border border-grey-85 bg-grey-95 px-2.5 py-1.5 text-xs text-error">
                {item.reason} — please upload again.
              </p>
            )}

            {item.files.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {item.files.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded border border-grey-85 bg-grey-95 px-2.5 py-1.5"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText size={14} strokeWidth={1.5} className="shrink-0 text-grey-50" />
                      <span className="truncate font-mono text-xs">{f.name}</span>
                    </span>
                    {f.canDelete && (
                      <Remove
                        url={`${base}/files/${f.id}`}
                        name={f.name}
                        headers={headers}
                        onDone={refresh}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Remove({
  url,
  name,
  headers,
  onDone,
}: {
  url: string;
  name: string;
  headers: Record<string, string>;
  onDone: () => void;
}) {
  const toast = useToast();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" className="underline" aria-label={`Remove ${name}`}>
          Remove
        </Button>
      }
      title="Remove this file?"
      description={name}
      confirmLabel="Remove"
      onConfirm={() =>
        void api(url, "DELETE", undefined, headers)
          .then(onDone)
          .catch((error: unknown) => toast(messageOf(error)))
      }
    />
  );
}

function PinGate({ base, onPass }: { base: string; onPass: (pass: string) => void }) {
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const pin = digits.join("");

  function change(i: number, value: string) {
    const typed = value.replace(/\D/g, "");
    if (!typed) return setDigits(digits.map((d, n) => (n === i ? "" : d)));
    const next = [...digits];
    typed
      .slice(0, 4 - i)
      .split("")
      .forEach((c, n) => (next[i + n] = c));
    setDigits(next);
    boxes.current[Math.min(i + typed.length, 3)]?.focus();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pin.length !== 4 || busy) return;
    setError("");
    setBusy(true);
    try {
      onPass((await api<{ pass: string }>(`${base}/pin`, "POST", { pin })).pass);
    } catch (err) {
      setDigits(["", "", "", ""]);
      setError(messageOf(err));
      boxes.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col items-center gap-4 border border-grey-85 p-6 text-center"
    >
      <div className="flex items-center justify-center gap-2">
        <Lock size={16} strokeWidth={1.5} />
        <h1 className="text-title">Enter the PIN</h1>
      </div>
      <p className="text-grey-50">
        Your CA gave you a 4-digit PIN for this link. Enter it to see and upload your documents.
      </p>
      <div>
        <div className="flex justify-center gap-2" role="group" aria-label="4-digit PIN">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                boxes.current[i] = el;
              }}
              aria-label={`PIN digit ${i + 1}`}
              inputMode="numeric"
              autoComplete="off"
              autoFocus={i === 0}
              maxLength={4}
              value={d}
              onChange={(e) => change(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !d && i > 0) boxes.current[i - 1]?.focus();
              }}
              className="h-12 w-12 rounded border border-ink bg-paper text-center font-mono text-lg outline-none focus:border-2"
            />
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-error">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" className="w-full" disabled={pin.length !== 4 || busy}>
        {busy ? "Checking" : "Continue"}
      </Button>
    </form>
  );
}

function NoteBox({ base, headers }: { base: string; headers: Record<string, string> }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim() || busy) return;
    setBusy(true);
    try {
      await api(`${base}/note`, "POST", { note }, headers);
      setNote("");
      toast("Note sent");
    } catch (error) {
      toast(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={send}
      className="flex flex-col gap-3 rounded border border-grey-85 bg-paper p-4"
    >
      <Field label="Message to your CA (optional)">
        {(c) => (
          <Textarea
            {...c}
            placeholder="Add any context or note about your documents..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="secondary" disabled={!note.trim() || busy}>
          {busy ? "Sending..." : "Send note"}
        </Button>
      </div>
    </form>
  );
}
