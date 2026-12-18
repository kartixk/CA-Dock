"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, apiList, messageOf, params } from "@/lib/api";
import { useDebounced } from "@/lib/query";
import { showDate } from "@/lib/work";
import type { Owner } from "./console";

export type DemoRequest = {
  id: string;
  name: string;
  firmName: string;
  email: string;
  phone: string;
  city: string;
  staffBand: string;
  message: string | null;
  status: "NEW" | "CONTACTED" | "CLOSED";
  createdAt: string;
};

const STATUSES = [
  { value: "NEW", label: "New" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "CLOSED", label: "Closed" },
];

export function DemoRequests({
  owner,
  onCreateFirm,
}: {
  owner: Owner;
  onCreateFirm: (request: DemoRequest) => void;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const [text, setText] = useState("");
  const [status, setStatus] = useState("all");
  const [order, setOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const q = useDebounced(text);
  const url = `/platform/demo-requests${params({ q, status, page, sort: `createdAt:${order}` })}`;
  const list = useQuery({
    queryKey: ["platform", "demos", url],
    queryFn: () => apiList<DemoRequest>(url),
    placeholderData: keepPreviousData,
  });

  async function move(id: string, next: string) {
    try {
      await api(
        `/platform/demo-requests/${id}`,
        "PATCH",
        { status: next },
        { "X-CSRF-Token": owner.csrfToken },
      );
      await queries.invalidateQueries({ queryKey: ["platform", "demos"] });
      toast("Saved");
    } catch (error) {
      toast(messageOf(error));
    }
  }

  const filter = (apply: () => void) => {
    apply();
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search requests"
          placeholder="Name, firm or email"
          className="max-w-xs"
          value={text}
          onChange={(e) => filter(() => setText(e.target.value))}
        />
        <Select
          aria-label="Request status"
          className="w-44"
          value={status}
          onValueChange={(v) => filter(() => setStatus(v))}
          options={[{ value: "all", label: "Any status" }, ...STATUSES]}
        />
        <Select
          aria-label="Order"
          className="w-44"
          value={order}
          onValueChange={(v) => filter(() => setOrder(v))}
          options={[
            { value: "desc", label: "Newest first" },
            { value: "asc", label: "Oldest first" },
          ]}
        />
      </div>

      {queryState(list) ??
        (list.data!.data.length === 0 ? (
          <EmptyState
            message={q || status !== "all" ? "No requests match." : "No demo requests yet."}
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Name</Th>
                  <Th>Firm</Th>
                  <Th>Contact</Th>
                  <Th>City</Th>
                  <Th>Staff</Th>
                  <Th>Message</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.data.map((r) => (
                  <Tr key={r.id}>
                    <Td mono>{showDate(r.createdAt)}</Td>
                    <Td>{r.name}</Td>
                    <Td className="font-semibold">{r.firmName}</Td>
                    <Td mono className="text-sm">
                      {r.email}
                      <br />
                      {r.phone}
                    </Td>
                    <Td>{r.city}</Td>
                    <Td mono>{r.staffBand}</Td>
                    <Td className="max-w-64 whitespace-pre-wrap">{r.message ?? "-"}</Td>
                    <Td>
                      <Select
                        aria-label={`Status of ${r.firmName}`}
                        className="w-36"
                        value={r.status}
                        onValueChange={(v) => move(r.id, v)}
                        options={STATUSES}
                      />
                    </Td>
                    <Td>
                      <Button variant="secondary" onClick={() => onCreateFirm(r)}>
                        Create firm
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={25} total={list.data!.meta.total} onPage={setPage} />
          </>
        ))}
    </div>
  );
}
