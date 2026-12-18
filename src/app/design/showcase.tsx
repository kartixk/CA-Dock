"use client";

import { useState } from "react";
import { Badge, StatusSquare } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog, Drawer, Modal } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { DashboardSkeleton, DetailSkeleton } from "@/components/ui/skeletons";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { Pagination, SortHeader, Table, Td, Th, Tr } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatINR } from "@/lib/format";

const COLOURS = [
  ["--ink", "bg-ink"],
  ["--paper", "bg-paper"],
  ["--grey-95", "bg-grey-95"],
  ["--grey-85", "bg-grey-85"],
  ["--grey-50", "bg-grey-50"],
  ["--grey-20", "bg-grey-20"],
  ["--error", "bg-error"],
  ["--ok", "bg-ok"],
];

const ROWS = [
  {
    client: "Ravi Teja Traders",
    pan: "ABCDE****F",
    status: "Collecting docs",
    done: 3,
    fee: 4500,
    due: new Date("2026-12-20"),
  },
  {
    client: "Lakshmi Textiles Pvt Ltd",
    pan: "FGHIJ****K",
    status: "In progress",
    done: 6,
    fee: 125000,
    due: new Date("2027-01-07"),
  },
  {
    client: "Sri Venkateswara Agencies",
    pan: "KLMNO****P",
    status: "Ready to file",
    done: 9,
    fee: 18000,
    due: new Date("2026-12-31"),
  },
];

const services = [
  { value: "gst", label: "GST monthly" },
  { value: "tds", label: "TDS quarterly" },
  { value: "itr", label: "ITR" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 border-b border-grey-85 pb-2 text-md">{title}</h2>
      <div className="flex flex-col items-start gap-4">{children}</div>
    </section>
  );
}

export function Showcase() {
  const toast = useToast();
  const [asc, setAsc] = useState(true);
  const [page, setPage] = useState(1);
  const rows = [...ROWS].sort((a, b) => (asc ? 1 : -1) * a.client.localeCompare(b.client));

  return (
    <>
      <Section title="Colours">
        <div className="flex flex-wrap gap-4">
          {COLOURS.map(([name, bg]) => (
            <div key={name}>
              <div className={`h-12 w-24 border border-grey-85 ${bg}`} />
              <p className="font-mono text-xs">{name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <p className="text-stat font-mono">12,34,567</p>
        <p className="text-title font-semibold">Page title, 20 semibold</p>
        <p className="text-md">Section, 16</p>
        <p>Body, 14. Sharma &amp; Associates, Chartered Accountants, Visakhapatnam</p>
        <p className="text-sm">Label, 13</p>
        <p className="text-xs text-grey-50">Helper, 12</p>
        <p className="text-label font-semibold tracking-wider uppercase">Section label, 11</p>
        <p className="font-mono">ABCDE1234F · 37ABCDE1234F1Z5 · {formatINR(1234567)}</p>
      </Section>

      <Section title="Buttons">
        {(["primary", "secondary", "ghost"] as const).map((variant) => (
          <div key={variant} className="flex gap-3">
            <Button variant={variant}>Add client</Button>
            <Button variant={variant} disabled>
              Disabled
            </Button>
          </div>
        ))}
      </Section>

      <Section title="Form controls">
        <div className="grid w-full max-w-2xl grid-cols-2 gap-4">
          <Field label="Client name" helper="As on PAN card">
            {(c) => <Input {...c} placeholder="Ravi Teja Traders" />}
          </Field>
          <Field label="PAN" error="Enter PAN as AAAAA9999A">
            {(c) => <Input {...c} defaultValue="ABCDE12" className="font-mono uppercase" />}
          </Field>
          <Field label="Service">{(c) => <Select {...c} options={services} />}</Field>
          <Field label="Service (error)" error="Choose a service">
            {(c) => <Select {...c} options={services} />}
          </Field>
          <Field label="Disabled">
            {(c) => <Input {...c} disabled defaultValue="FY 2025-26" />}
          </Field>
          <Field label="Notes">{(c) => <Textarea {...c} />}</Field>
        </div>
        <div className="flex gap-6">
          {[
            { id: "c1", label: "Unchecked", checked: false, disabled: false },
            { id: "c2", label: "Checked", checked: true, disabled: false },
            { id: "c3", label: "Disabled", checked: true, disabled: true },
          ].map((c) => (
            <label key={c.id} className="flex items-center gap-2">
              <Checkbox defaultChecked={c.checked} disabled={c.disabled} />
              {c.label}
            </label>
          ))}
        </div>
      </Section>

      <Section title="Badges, status and progress">
        <div className="flex gap-2">
          {["Pending", "In progress", "Done", "Filed", "Urgent"].map((s) => (
            <Badge key={s}>{s}</Badge>
          ))}
        </div>
        <div className="flex gap-6">
          <StatusSquare state="empty" label="Pending" />
          <StatusSquare state="half" label="In progress" />
          <StatusSquare state="full" label="Done" />
        </div>
        <Progress done={0} total={9} />
        <Progress done={6} total={9} />
        <Progress done={9} total={9} />
      </Section>

      <Section title="Table">
        <div className="w-full">
          <Table>
            <thead>
              <tr>
                <SortHeader
                  label="Client"
                  direction={asc ? "asc" : "desc"}
                  onSort={() => setAsc(!asc)}
                />
                <Th>PAN</Th>
                <Th>Status</Th>
                <Th>Progress</Th>
                <Th>Due date</Th>
                <Th className="text-right">Fee</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Tr key={r.pan}>
                  <Td>{r.client}</Td>
                  <Td mono>{r.pan}</Td>
                  <Td>
                    <Badge>{r.status}</Badge>
                  </Td>
                  <Td>
                    <Progress done={r.done} total={9} />
                  </Td>
                  <Td mono>{formatDate(r.due)}</Td>
                  <Td numeric>{formatINR(r.fee)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageSize={25} total={60} onPage={setPage} />
        </div>
      </Section>

      <Section title="Loading: record page">
        <DetailSkeleton />
      </Section>
      <Section title="Loading: dashboard">
        <DashboardSkeleton />
      </Section>
      <Section title="Loading, empty, error">
        <div className="grid w-full grid-cols-3 gap-4">
          <LoadingState rows={3} />
          <EmptyState
            message="No clients yet. Add your first client."
            action={<Button>Add client</Button>}
          />
          <ErrorState message="Clients could not be loaded." onRetry={() => toast("Retrying")} />
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="checklist" className="w-full">
          <TabsList>
            {["Checklist", "Documents", "Tasks"].map((t) => (
              <TabsTrigger key={t} value={t.toLowerCase()}>
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
          {["checklist", "documents", "tasks"].map((t) => (
            <TabsContent key={t} value={t}>
              Content of the {t} tab.
            </TabsContent>
          ))}
        </Tabs>
      </Section>

      <Section title="Modal, drawer, confirm, toast">
        <div className="flex gap-3">
          <Modal title="Add client" trigger={<Button variant="secondary">Open modal</Button>}>
            <Field label="Name">{(c) => <Input {...c} />}</Field>
          </Modal>
          <Drawer title="New task" trigger={<Button variant="secondary">Open drawer</Button>}>
            <Field label="Title">{(c) => <Input {...c} />}</Field>
          </Drawer>
          <ConfirmDialog
            title="Delete document"
            description="Delete form16.pdf? This cannot be undone."
            confirmLabel="Delete"
            onConfirm={() => toast("Document deleted")}
            trigger={<Button variant="secondary">Delete</Button>}
          />
          <Button variant="secondary" onClick={() => toast("Client saved")}>
            Show toast
          </Button>
        </div>
      </Section>
    </>
  );
}
