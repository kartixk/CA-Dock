"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { queryState } from "@/components/data/query-state";
import { Uploader } from "@/components/data/uploader";
import { Badge } from "@/components/ui/badge";
import { Drawer } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Pagination, SortHeader, Table, Td, Th, Tr } from "@/components/ui/table";
import { api } from "@/lib/api";
import { uploadFile } from "@/lib/upload";
import { fileSize, showDate, type Checklist, type Doc } from "@/lib/work";
import { DocumentPanel } from "./document-panel";

const PAGE = 25;
type Field = "name" | "at" | "size";

/** S17 Documents tab. */
export function DocumentsTab({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const queries = useQueryClient();
  const [target, setTarget] = useState("none");
  const [openId, setOpenId] = useState<string>();
  const [rejecting, setRejecting] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ field: Field; direction: "asc" | "desc" }>({
    field: "at",
    direction: "desc",
  });
  const documents = useQuery({
    queryKey: ["documents", "project", projectId],
    queryFn: () => api<Doc[]>(`/projects/${projectId}/documents`),
  });
  const checklist = useQuery({
    queryKey: ["checklist", projectId],
    queryFn: () => api<Checklist>(`/projects/${projectId}/nodes`),
  });
  const items = (checklist.data?.nodes ?? []).filter((n) => n.type === "DOCUMENT");
  const label = (key: string | null) => items.find((n) => n.key === key)?.label ?? "Other";

  // A project holds at most a few hundred files, so this list is filtered here.
  const sorted = (documents.data ?? [])
    .filter((d) => d.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const order =
        sort.field === "size" ? a.size - b.size : a[sort.field].localeCompare(b[sort.field]);
      return sort.direction === "asc" ? order : -order;
    });
  const rows = sorted.slice((page - 1) * PAGE, page * PAGE);
  const open = documents.data?.find((d) => d.id === openId);

  const header = (field: Field, text: string) => (
    <SortHeader
      label={text}
      direction={sort.field === field ? sort.direction : undefined}
      onSort={() =>
        setSort({
          field,
          direction: sort.field === field && sort.direction === "asc" ? "desc" : "asc",
        })
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-3">
        <Select
          aria-label="Upload to"
          className="w-64"
          value={target}
          onValueChange={setTarget}
          options={[
            { value: "none", label: "Other documents" },
            ...items.map((n) => ({ value: n.key, label: n.label })),
          ]}
        />
        <div className="min-w-64 flex-1">
          <Uploader
            dropZone
            label="Upload files, or drop them here"
            onDone={() => queries.invalidateQueries()}
            upload={(file, onProgress) =>
              uploadFile(file, {
                onProgress,
                sign: (info) =>
                  api("/documents/sign", "POST", {
                    ...info,
                    projectId,
                    nodeKey: target === "none" ? null : target,
                  }),
                complete: (ticket) => api("/documents/complete", "POST", { ticket }),
              })
            }
          />
        </div>
      </div>

      <Input
        aria-label="Search documents"
        placeholder="File name"
        className="max-w-xs"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />

      {queryState(documents) ??
        (rows.length === 0 ? (
          <EmptyState message={search ? "No files match." : "No documents yet."} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {header("name", "File name")}
                  <Th>Item</Th>
                  <Th>Uploaded by</Th>
                  {header("at", "Date")}
                  {header("size", "Size")}
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <Tr key={d.id}>
                    <Td mono>
                      <button
                        type="button"
                        className="text-left hover:underline"
                        onClick={() => {
                          setRejecting(false);
                          setOpenId(d.id);
                        }}
                      >
                        {d.name}
                      </button>
                    </Td>
                    <Td>{label(d.nodeKey)}</Td>
                    <Td>{d.uploadedBy}</Td>
                    <Td mono>{showDate(d.at)}</Td>
                    <Td mono>{fileSize(d.size)}</Td>
                    <Td>
                      <Badge>{d.status}</Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE} total={sorted.length} onPage={setPage} />
          </>
        ))}

      <Drawer
        trigger={<span />}
        title="Document"
        open={Boolean(open)}
        onOpenChange={(next) => !next && setOpenId(undefined)}
      >
        {open && (
          <DocumentPanel
            key={open.id}
            doc={open}
            canEdit={canEdit}
            rejecting={rejecting}
            setRejecting={setRejecting}
            onGone={() => setOpenId(undefined)}
          />
        )}
      </Drawer>
    </div>
  );
}
