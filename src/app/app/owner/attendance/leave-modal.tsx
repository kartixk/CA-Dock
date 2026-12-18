"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryState } from "@/components/data/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Modal } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api, messageOf } from "@/lib/api";
import { showIso, type Leave } from "@/lib/owner";

/** S31. Pending requests first, with Approve and Reject. */
export function LeaveModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const list = useQuery({
    queryKey: ["leave", "all"],
    queryFn: () => api<Leave[]>("/leave"),
    enabled: open,
  });
  async function decide(id: string, what: "approve" | "reject") {
    try {
      await api(`/leave/${id}/${what}`, "POST");
      await queries.invalidateQueries({ queryKey: ["leave"] });
      await queries.invalidateQueries({ queryKey: ["attendance"] });
      toast(what === "approve" ? "Leave approved" : "Leave rejected");
    } catch (error) {
      toast(messageOf(error));
    }
  }
  const waiting = queryState(list);
  return (
    <Modal trigger={<span />} open={open} onOpenChange={onOpenChange} title="Leave requests">
      {waiting ??
        (list.data!.length === 0 ? (
          <EmptyState message="No leave requests yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>From</Th>
                <Th>To</Th>
                <Th>Reason</Th>
                <Th>Status</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {list.data!.map((r) => (
                <Tr key={r.id}>
                  <Td>{r.user?.name}</Td>
                  <Td mono>{showIso(r.fromDate)}</Td>
                  <Td mono>{showIso(r.toDate)}</Td>
                  <Td className="max-w-48 truncate" title={r.reason}>
                    {r.reason}
                  </Td>
                  <Td>
                    <Badge>{r.status}</Badge>
                  </Td>
                  <Td className="text-right whitespace-nowrap">
                    {r.status === "PENDING" && (
                      <span className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          className="h-7"
                          onClick={() => void decide(r.id, "approve")}
                        >
                          Approve
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button variant="ghost" className="h-7">
                              Reject
                            </Button>
                          }
                          title="Reject this leave?"
                          description={`${r.user?.name}, ${showIso(r.fromDate)} to ${showIso(r.toDate)}`}
                          confirmLabel="Reject"
                          onConfirm={() => void decide(r.id, "reject")}
                        />
                      </span>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ))}
    </Modal>
  );
}
