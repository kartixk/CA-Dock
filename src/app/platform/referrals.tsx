"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Modal } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, apiList, ApiError, messageOf, params } from "@/lib/api";
import { useDebounced } from "@/lib/query";
import { showDate } from "@/lib/work";
import type { Owner } from "./console";

type Status = "INVITED" | "SIGNED_UP" | "PAID" | "REWARDED" | "REJECTED";
type Referral = {
  id: string;
  code: string;
  email: string;
  status: Status;
  referrer: string;
  referredFirm: string | null;
  createdAt: string;
};
type Credit = {
  id: string;
  firm: string;
  months: number;
  reason: string;
  expiresAt: string;
  createdAt: string;
};
type FirmOption = { id: string; name: string };

const STATUS_LABEL: Record<Status, string> = {
  INVITED: "Invited",
  SIGNED_UP: "Signed up",
  PAID: "Paid",
  REWARDED: "Rewarded",
  REJECTED: "Rejected",
};

/** S40 Referrals: every referral, approve or reject, and credits granted by hand. */
export function Referrals({ owner }: { owner: Owner }) {
  return (
    <div className="flex flex-col gap-6">
      <ReferralList owner={owner} />
      <CreditList owner={owner} />
    </div>
  );
}

function ReferralList({ owner }: { owner: Owner }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [text, setText] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const q = useDebounced(text);
  const url = `/platform/referrals${params({ q, status, page })}`;
  const list = useQuery({
    queryKey: ["platform", "referrals", url],
    queryFn: () => apiList<Referral>(url),
    placeholderData: keepPreviousData,
  });

  async function decide(id: string, action: "approve" | "reject") {
    try {
      await api(`/platform/referrals/${id}/${action}`, "POST", undefined, {
        "X-CSRF-Token": owner.csrfToken,
      });
      await queries.invalidateQueries({ queryKey: ["platform", "referrals"] });
      await queries.invalidateQueries({ queryKey: ["platform", "credits"] });
      toast(action === "approve" ? "Approved. Both firms credited." : "Rejected");
    } catch (error) {
      toast(messageOf(error));
    }
  }

  const filter = (apply: () => void) => {
    apply();
    setPage(1);
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search referrals"
          placeholder="Firm, email or code"
          className="max-w-xs"
          value={text}
          onChange={(e) => filter(() => setText(e.target.value))}
        />
        <Select
          aria-label="Referral status"
          className="w-44"
          value={status}
          onValueChange={(v) => filter(() => setStatus(v))}
          options={[
            { value: "all", label: "Any status" },
            ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label })),
          ]}
        />
      </div>

      {queryState(list) ??
        (list.data!.data.length === 0 ? (
          <EmptyState
            message={q || status !== "all" ? "No referrals match." : "No referrals yet."}
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Referred by</Th>
                  <Th>Code</Th>
                  <Th>Invited email</Th>
                  <Th>Firm that joined</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.data.map((r) => (
                  <Tr key={r.id}>
                    <Td mono>{showDate(r.createdAt)}</Td>
                    <Td className="font-semibold">{r.referrer}</Td>
                    <Td mono>{r.code}</Td>
                    <Td mono className="text-sm">
                      {r.email}
                    </Td>
                    <Td>{r.referredFirm ?? "-"}</Td>
                    <Td>
                      <Badge>{STATUS_LABEL[r.status]}</Badge>
                    </Td>
                    <Td>
                      {(r.status === "SIGNED_UP" || r.status === "PAID") && (
                        <ConfirmDialog
                          trigger={<Button variant="secondary">Approve</Button>}
                          title="Approve this referral?"
                          description="Both firms get 1 free month, up to 6 months through referrals."
                          confirmLabel="Approve"
                          onConfirm={() => void decide(r.id, "approve")}
                        />
                      )}
                      {r.status !== "REWARDED" && r.status !== "REJECTED" && (
                        <ConfirmDialog
                          trigger={<Button variant="ghost">Reject</Button>}
                          title="Reject this referral?"
                          description="No credit is given for it."
                          confirmLabel="Reject"
                          onConfirm={() => void decide(r.id, "reject")}
                        />
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={25} total={list.data!.meta.total} onPage={setPage} />
          </>
        ))}
    </section>
  );
}

function CreditList({ owner }: { owner: Owner }) {
  const [page, setPage] = useState(1);
  const [granting, setGranting] = useState(false);
  const url = `/platform/credits${params({ page })}`;
  const list = useQuery({
    queryKey: ["platform", "credits", url],
    queryFn: () => apiList<Credit>(url),
    placeholderData: keepPreviousData,
  });

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-md font-semibold">Credits</h2>
        <Modal
          trigger={<Button>Grant credit</Button>}
          title="Grant credit"
          open={granting}
          onOpenChange={setGranting}
        >
          <GrantCredit owner={owner} onDone={() => setGranting(false)} />
        </Modal>
      </div>
      {queryState(list) ??
        (list.data!.data.length === 0 ? (
          <EmptyState message="No credits yet." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Firm</Th>
                  <Th className="text-right">Months</Th>
                  <Th>Reason</Th>
                  <Th>Expires</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.data.map((c) => (
                  <Tr key={c.id}>
                    <Td mono>{showDate(c.createdAt)}</Td>
                    <Td className="font-semibold">{c.firm}</Td>
                    <Td numeric>{c.months}</Td>
                    <Td>{c.reason}</Td>
                    <Td mono>{showDate(c.expiresAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={25} total={list.data!.meta.total} onPage={setPage} />
          </>
        ))}
    </section>
  );
}

function GrantCredit({ owner, onDone }: { owner: Owner; onDone: () => void }) {
  const toast = useToast();
  const queries = useQueryClient();
  const [text, setText] = useState("");
  const [firm, setFirm] = useState<FirmOption>();
  const [months, setMonths] = useState("1");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const q = useDebounced(text);
  const found = useQuery({
    queryKey: ["platform", "firm-picker", q],
    queryFn: () => apiList<FirmOption>(`/platform/firms${params({ q, pageSize: 8 })}`),
    enabled: q.length >= 2 && !firm,
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await api(
        "/platform/credits",
        "POST",
        { firmId: firm?.id ?? "", months: Number(months), reason },
        { "X-CSRF-Token": owner.csrfToken },
      );
      await queries.invalidateQueries({ queryKey: ["platform", "credits"] });
      toast("Credit granted");
      onDone();
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      setErrors(Object.keys(fields).length ? fields : { form: messageOf(error) });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <Field label="Firm" error={errors.firmId}>
        {(c) =>
          firm ? (
            <div className="flex items-center justify-between gap-2 rounded border border-grey-85 px-2 py-1">
              <span className="font-semibold">{firm.name}</span>
              <Button variant="ghost" onClick={() => setFirm(undefined)}>
                Change
              </Button>
            </div>
          ) : (
            <>
              <Input
                {...c}
                placeholder="Type 2 letters of the firm name"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {q.length >= 2 && found.data && (
                <ul className="rounded border border-grey-85">
                  {found.data.data.length === 0 && <li className="px-2 py-1">No firm found.</li>}
                  {found.data.data.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        className="h-9 w-full px-2 text-left hover:bg-grey-95"
                        onClick={() => setFirm(f)}
                      >
                        {f.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        }
      </Field>
      <Field label="Months (1 to 12)" error={errors.months}>
        {(c) => (
          <Input
            {...c}
            inputMode="numeric"
            className="w-24 font-mono"
            value={months}
            onChange={(e) => setMonths(e.target.value.replace(/\D/g, ""))}
          />
        )}
      </Field>
      <Field label="Reason" error={errors.reason}>
        {(c) => <Input {...c} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
      {errors.form && (
        <p role="alert" className="text-error">
          {errors.form}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={busy || !firm}>
        Grant credit
      </Button>
    </form>
  );
}
