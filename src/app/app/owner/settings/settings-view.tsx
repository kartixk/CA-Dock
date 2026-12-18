"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Switch } from "@/components/ui/switch";
import { Pagination, Table, Td, Th, Tr } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, apiList, messageOf } from "@/lib/api";
import { MONTHS, SERVICE_LABEL, type FirmData, type SettingsData } from "@/lib/owner";
import { STATES } from "@/lib/states";
import { showDateTime } from "@/lib/work";

const TABS = [
  ["firm", "Firm"],
  // On hold (PRD S36): the Email domain tab is switched off until the owner has researched it.
  // ["domain", "Email domain"],
  ["hours", "Working hours"],
  ["services", "Services"],
  ["localisation", "Localisation"],
  ["security", "Security"],
  ["billing", "Plan and billing"],
  ["danger", "Danger zone"],
] as const;

/** S36. One tab per area; each tab saves on its own. */
export function SettingsView() {
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: () => api<SettingsData>("/settings"),
  });
  const firm = useQuery({ queryKey: ["settings", "firm"], queryFn: () => api<FirmData>("/firm") });
  const waiting = queryState(settings) ?? queryState(firm);
  return (
    <div className="flex flex-col gap-3">
      <h1 className="sr-only">Settings</h1>
      {waiting ?? (
        <Tabs defaultValue="firm">
          <TabsList className="overflow-x-auto overflow-y-hidden">
            {TABS.map(([value, label]) => (
              <TabsTrigger key={value} value={value} className="whitespace-nowrap">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="firm">
            <FirmTab firm={firm.data!} />
          </TabsContent>
          {/* On hold: <TabsContent value="domain"><DomainTab data={settings.data!} /></TabsContent> */}
          <TabsContent value="hours">
            <HoursTab data={settings.data!} />
          </TabsContent>
          <TabsContent value="services">
            <ServicesTab data={settings.data!} />
          </TabsContent>
          <TabsContent value="localisation">
            <LocalisationTab data={settings.data!} />
          </TabsContent>
          <TabsContent value="security">
            <SecurityTab data={settings.data!} />
          </TabsContent>
          <TabsContent value="billing">
            <BillingTab data={settings.data!} />
          </TabsContent>
          <TabsContent value="danger">
            <DangerTab />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

/** Save helper: sends, refreshes settings, shows field errors from the server. */
function useSaver() {
  const toast = useToast();
  const queries = useQueryClient();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function save(run: () => Promise<unknown>, done = "Saved") {
    setBusy(true);
    setErrors({});
    try {
      await run();
      await queries.invalidateQueries({ queryKey: ["settings"] });
      await queries.invalidateQueries({ queryKey: ["preferences"] });
      toast(done);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length) setErrors(error.fields);
      else toast(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return { save, errors, busy };
}

const Panel = ({ children }: { children: React.ReactNode }) => (
  <div className="flex max-w-xl flex-col gap-4">{children}</div>
);

function FirmTab({ firm }: { firm: FirmData }) {
  const { save, errors, busy } = useSaver();
  const [v, setV] = useState(firm);
  const set = (k: keyof FirmData) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value });
  return (
    <Panel>
      <Field label="Firm name" error={errors.name}>
        {(c) => <Input {...c} value={v.name} onChange={set("name")} />}
      </Field>
      <Field label="Registration number (optional)" error={errors.registrationNumber}>
        {(c) => (
          <Input
            {...c}
            className="font-mono"
            value={v.registrationNumber}
            onChange={set("registrationNumber")}
          />
        )}
      </Field>
      <Field label="GSTIN (optional)" error={errors.gstin}>
        {(c) => (
          <Input
            {...c}
            className="font-mono uppercase"
            maxLength={15}
            value={v.gstin}
            onChange={set("gstin")}
          />
        )}
      </Field>
      <Field label="Address" error={errors.address}>
        {(c) => <Textarea {...c} rows={2} value={v.address} onChange={set("address")} />}
      </Field>
      <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
        <Field label="State" error={errors.state}>
          {(c) => (
            <Select
              {...c}
              value={v.state}
              onValueChange={(s) => setV({ ...v, state: s })}
              options={STATES.map((s) => ({ value: s, label: s }))}
            />
          )}
        </Field>
        <Field label="City" error={errors.city}>
          {(c) => <Input {...c} value={v.city} onChange={set("city")} />}
        </Field>
      </div>
      <Field label="Phone" error={errors.phone}>
        {(c) => (
          <Input
            {...c}
            className="font-mono"
            inputMode="tel"
            value={v.phone}
            onChange={set("phone")}
          />
        )}
      </Field>
      <p className="text-xs text-grey-50">
        Logo upload is added later; there is nothing to upload it to yet.
      </p>
      <div>
        <Button
          disabled={busy}
          onClick={() =>
            void save(() => api("/firm", "PATCH", { ...v, gstin: v.gstin.toUpperCase() }))
          }
        >
          Save
        </Button>
      </div>
    </Panel>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept for when the tab comes back
function DomainTab({ data }: { data: SettingsData }) {
  const { save, errors, busy } = useSaver();
  const [domain, setDomain] = useState(data.emailDomain.domain);
  const d = data.emailDomain;
  return (
    <Panel>
      <p>
        Mail to your clients can go out from your own domain. Add the domain, put the records below
        in your DNS, then check.
      </p>
      <Field label="Domain" error={errors.emailDomain} helper="For example sharmaca.in">
        {(c) => (
          <Input
            {...c}
            className="font-mono"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
          />
        )}
      </Field>
      <div className="flex items-center gap-2">
        <Button
          disabled={busy || domain.trim().length < 4}
          onClick={() =>
            void save(
              () => api("/settings/email-domain", "PUT", { emailDomain: domain }),
              "Domain added",
            )
          }
        >
          {d.domain ? "Save domain" : "Add domain"}
        </Button>
        {d.domain && (
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void save(async () => {
                  const r = await api<{ verified: boolean }>(
                    "/settings/email-domain/check",
                    "POST",
                  );
                  if (!r.verified)
                    throw new ApiError(
                      409,
                      "NOT_YET",
                      "Not verified yet. DNS changes can take a few hours.",
                    );
                }, "Domain verified")
              }
            >
              Check now
            </Button>
            <Badge className={d.status === "VERIFIED" ? "" : "border-grey-50 text-grey-50"}>
              {d.status === "VERIFIED" ? "Verified" : "Not verified"}
            </Badge>
          </>
        )}
      </div>
      {d.records.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Type</Th>
              <Th>Name</Th>
              <Th>Value</Th>
            </tr>
          </thead>
          <tbody>
            {d.records.map((r, i) => (
              <Tr key={i}>
                <Td mono>{r.type}</Td>
                <Td mono className="break-all">
                  {r.name}
                </Td>
                <Td mono className="break-all whitespace-normal">
                  {r.priority !== undefined ? `${r.priority} ` : ""}
                  {r.value}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Panel>
  );
}

function HoursTab({ data }: { data: SettingsData }) {
  const { save, errors, busy } = useSaver();
  const [v, setV] = useState({ ...data.workingHours });
  const num = (k: "halfDayMinutes" | "idleMinutes") => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: Number(e.target.value.replace(/\D/g, "")) });
  return (
    <Panel>
      <div className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
        <Field label="Start time" error={errors.start}>
          {(c) => (
            <Input
              {...c}
              type="time"
              className="font-mono"
              value={v.start}
              onChange={(e) => setV({ ...v, start: e.target.value })}
            />
          )}
        </Field>
        <Field label="End time" error={errors.end}>
          {(c) => (
            <Input
              {...c}
              type="time"
              className="font-mono"
              value={v.end}
              onChange={(e) => setV({ ...v, end: e.target.value })}
            />
          )}
        </Field>
        <Field label="Late after" error={errors.lateAfter}>
          {(c) => (
            <Input
              {...c}
              type="time"
              className="font-mono"
              value={v.lateAfter}
              onChange={(e) => setV({ ...v, lateAfter: e.target.value })}
            />
          )}
        </Field>
      </div>
      <Field
        label="Half-day threshold (minutes)"
        error={errors.halfDayMinutes}
        helper={`Worked time from this counts as a half day; twice this is a full day (${v.halfDayMinutes * 2} minutes).`}
      >
        {(c) => (
          <Input
            {...c}
            inputMode="numeric"
            className="font-mono"
            value={v.halfDayMinutes}
            onChange={num("halfDayMinutes")}
          />
        )}
      </Field>
      <Field
        label="Idle limit (minutes)"
        error={errors.idleMinutes}
        helper="A gap with no activity longer than this is not counted as worked time."
      >
        {(c) => (
          <Input
            {...c}
            inputMode="numeric"
            className="font-mono"
            value={v.idleMinutes}
            onChange={num("idleMinutes")}
          />
        )}
      </Field>
      <div>
        <Button
          disabled={busy}
          onClick={() => void save(() => api("/settings/working-hours", "PUT", v))}
        >
          Save
        </Button>
      </div>
    </Panel>
  );
}

function ServicesTab({ data }: { data: SettingsData }) {
  const { save, busy } = useSaver();
  const on = new Set(data.services);
  const toggle = (key: string, next: boolean) => {
    const list = Object.keys(SERVICE_LABEL).filter((k) => (k === key ? next : on.has(k)));
    return save(() => api("/settings/services", "PUT", { services: list }));
  };
  return (
    <Panel>
      <p>
        Only the services switched on can be chosen when a project is created. Projects already made
        are not affected.
      </p>
      <ul className="border border-grey-85">
        {Object.entries(SERVICE_LABEL).map(([key, label]) => (
          <li
            key={key}
            className="flex items-center justify-between gap-3 border-b border-grey-85 px-3 py-2 last:border-b-0"
          >
            <span>{label}</span>
            <Switch
              on={on.has(key)}
              busy={busy || (on.size === 1 && on.has(key))}
              label={label}
              onChange={(next) => void toggle(key, next)}
            />
          </li>
        ))}
      </ul>
      <p className="text-xs text-grey-50">At least one service stays on.</p>
    </Panel>
  );
}

function LocalisationTab({ data }: { data: SettingsData }) {
  const { save, busy } = useSaver();
  const [month, setMonth] = useState(String(data.localisation.fyStartMonth));
  const fixed = (label: string, value: string) => (
    <Field label={label} helper="Fixed for now.">
      {(c) => <Input {...c} readOnly value={value} />}
    </Field>
  );
  return (
    <Panel>
      {fixed("Currency", data.localisation.currency)}
      {fixed("Language", data.localisation.language)}
      {fixed("Date format", data.localisation.dateFormat)}
      <Field
        label="Financial year starts in"
        helper="Used for the leave count of the year. Indian firms use April."
      >
        {(c) => (
          <Select
            {...c}
            value={month}
            onValueChange={setMonth}
            options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
          />
        )}
      </Field>
      <div>
        <Button
          disabled={busy}
          onClick={() =>
            void save(() => api("/settings/localisation", "PUT", { fyStartMonth: Number(month) }))
          }
        >
          Save
        </Button>
      </div>
    </Panel>
  );
}

function SecurityTab({ data }: { data: SettingsData }) {
  const { save, errors, busy } = useSaver();
  const [v, setV] = useState({ ...data.security });
  const [page, setPage] = useState(1);
  const [showLog, setShowLog] = useState(false);
  type Row = {
    id: string;
    at: string;
    action: string;
    target: string | null;
    userName: string | null;
    ip: string | null;
  };
  const log = useQuery({
    queryKey: ["settings", "audit", page],
    queryFn: () => apiList<Row>(`/settings/audit-log?page=${page}&pageSize=25`),
    enabled: showLog,
  });
  const num = (k: "sessionHours" | "idleMinutes") => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: Number(e.target.value.replace(/\D/g, "")) });
  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <Field
          label="Session length (hours)"
          error={errors.sessionHours}
          helper="After this a person has to sign in again. 1 to 24. Applies to new sign-ins."
        >
          {(c) => (
            <Input
              {...c}
              inputMode="numeric"
              className="font-mono"
              value={v.sessionHours}
              onChange={num("sessionHours")}
            />
          )}
        </Field>
        <Field
          label="Sign out when idle (minutes)"
          error={errors.idleMinutes}
          helper="10 to 120. Applies to everyone at once."
        >
          {(c) => (
            <Input
              {...c}
              inputMode="numeric"
              className="font-mono"
              value={v.idleMinutes}
              onChange={num("idleMinutes")}
            />
          )}
        </Field>
        <div className="flex items-center justify-between gap-3 border border-grey-85 px-3 py-2">
          <span>Require a PIN on upload links</span>
          <Switch
            on={v.requirePin}
            label="Require a PIN on upload links"
            onChange={(requirePin) => setV({ ...v, requirePin })}
          />
        </div>
        <div>
          <Button
            disabled={busy}
            onClick={() => void save(() => api("/settings/security", "PUT", v))}
          >
            Save
          </Button>
        </div>
      </Panel>
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <h2 className="text-md font-semibold">Audit log</h2>
          <Button variant="secondary" onClick={() => setShowLog(!showLog)}>
            {showLog ? "Hide" : "View audit log"}
          </Button>
        </div>
        {showLog &&
          (queryState(log) ??
            (log.data!.data.length === 0 ? (
              <EmptyState message="Nothing recorded yet." />
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      <Th>Time</Th>
                      <Th>Person</Th>
                      <Th>Action</Th>
                      <Th>Target</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {log.data!.data.map((r) => (
                      <Tr key={r.id}>
                        <Td mono className="whitespace-nowrap">
                          {showDateTime(r.at)}
                        </Td>
                        <Td>{r.userName ?? "-"}</Td>
                        <Td mono>{r.action}</Td>
                        <Td mono className="max-w-64 truncate" title={r.target ?? ""}>
                          {r.target ?? "-"}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
                <Pagination
                  page={page}
                  pageSize={25}
                  total={log.data!.meta.total}
                  onPage={setPage}
                />
              </>
            )))}
      </section>
    </div>
  );
}

function BillingTab({ data }: { data: SettingsData }) {
  return (
    <Panel>
      <dl className="grid grid-cols-[160px_1fr] gap-y-2 border border-grey-85 p-3">
        <dt className="text-grey-50">Current plan</dt>
        <dd className="font-mono">{data.billing.plan}</dd>
        <dt className="text-grey-50">Seats used</dt>
        <dd className="font-mono">{data.billing.seatsUsed}</dd>
      </dl>
      <div className="flex items-center gap-3">
        <Button variant="secondary" disabled>
          Change plan
        </Button>
        <span className="text-grey-50">
          Billing has not started yet, so there is nothing to change or pay.
        </span>
      </div>
      <EmptyState message="No invoices from CAdock yet." />
    </Panel>
  );
}

function DangerTab() {
  return (
    <Panel>
      <p className="text-grey-50">
        Exporting all data as a ZIP and deleting the firm are built in a later phase (hardening).
        They are off until then so nothing is removed by mistake.
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled>
          Export all data
        </Button>
        <Button variant="secondary" disabled>
          Delete firm
        </Button>
      </div>
    </Panel>
  );
}
