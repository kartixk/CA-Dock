import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="max-h-[70vh] overflow-auto rounded border border-grey-85">
      <table className={cn("w-full border-collapse text-left", className)} {...props} />
    </div>
  );
}

export function Th({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      className={cn(
        "sticky top-0 h-9 border-b border-grey-85 bg-grey-95 px-3 text-sm whitespace-nowrap",
        className,
      )}
      {...props}
    />
  );
}

export function Tr({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      className={cn("border-b border-grey-85 last:border-b-0 hover:bg-grey-95", className)}
      {...props}
    />
  );
}

/** `numeric` gives mono tabular figures, right aligned (amounts). `mono` is for IDs and dates. */
export function Td({
  className,
  mono,
  numeric,
  ...props
}: React.ComponentProps<"td"> & { mono?: boolean; numeric?: boolean }) {
  return (
    <td
      className={cn(
        "h-9 px-3",
        (mono || numeric) && "font-mono tabular-nums",
        numeric && "text-right",
        className,
      )}
      {...props}
    />
  );
}

export function SortHeader({
  label,
  direction,
  onSort,
  className,
}: {
  label: string;
  direction?: "asc" | "desc";
  onSort: () => void;
  className?: string;
}) {
  const Arrow = direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <Th
      aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : "none"}
      className={className}
    >
      <button
        type="button"
        onClick={onSort}
        className="inline-flex items-center gap-1 font-semibold"
      >
        {label}
        {direction && <Arrow size={16} strokeWidth={1.5} />}
      </button>
    </Th>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="font-mono text-xs text-grey-50 tabular-nums">
        {from}-{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" disabled={page >= last} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
