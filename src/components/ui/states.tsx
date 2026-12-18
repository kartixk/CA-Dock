import { cn } from "@/lib/cn";
import { Button } from "./button";

export function EmptyState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded border border-grey-85 p-4">
      <p>{message}</p>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded border border-error p-4">
      <p className="text-error">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton h-4 rounded-sm", className)} />;
}

/** Widths that differ from row to row, so the placeholder reads as text and not as a grid. */
const WIDTHS = ["w-4/5", "w-3/5", "w-11/12", "w-2/3", "w-3/4"];

/** A table with its header row: the shape of every list while it loads. */
export function LoadingState({ rows = 6 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="overflow-hidden rounded border border-grey-85"
    >
      <div className="grid h-9 grid-cols-[2fr_1.2fr_1fr_1fr] items-center gap-6 border-b border-grey-85 bg-grey-95 px-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-14" />
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-14" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="grid h-12 grid-cols-[2fr_1.2fr_1fr_1fr] items-center gap-6 border-b border-grey-85 px-3 last:border-b-0"
        >
          <Skeleton className={WIDTHS[i % WIDTHS.length]} />
          <Skeleton className={WIDTHS[(i + 2) % WIDTHS.length]} />
          <Skeleton className="w-1/2" />
          <Skeleton className="w-2/3" />
        </div>
      ))}
    </div>
  );
}
