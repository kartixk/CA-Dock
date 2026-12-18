import { cn } from "@/lib/cn";
import { LoadingState, Skeleton } from "./states";

/** A bordered card with a header and a few grey rows: the shape of a dashboard card. */
export function CardSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded border border-grey-85", className)}>
      <div className="flex items-center gap-2 border-b border-grey-85 px-3 py-2">
        <Skeleton className="size-7" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="ml-auto h-4 w-16" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-b border-grey-85 px-3 py-3 last:border-b-0"
        >
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Same grid as the dashboard, so nothing jumps when the data arrives. */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-1 flex-col gap-4">
      <div className="grid grid-cols-4 gap-3 max-xl:grid-cols-2 max-sm:grid-cols-1">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 rounded border border-grey-85 p-3">
            <Skeleton className="size-10" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-6 w-10" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-3 gap-4 max-xl:grid-cols-2 max-md:grid-cols-1">
        <CardSkeleton />
        <CardSkeleton rows={4} />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton rows={5} className="col-span-2 max-md:col-span-1" />
      </div>
    </div>
  );
}

/** Title with badges and buttons, tabs, a table, and optional side cards: a record page. */
export function DetailSkeleton({ side = true }: { side?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-16" />
        <div className="ml-auto flex gap-2 max-sm:hidden">
          <Skeleton className="h-10 w-16" />
          <Skeleton className="h-10 w-28" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>
      <div
        className={cn(
          "grid gap-6",
          side ? "grid-cols-[minmax(0,1fr)_380px] max-xl:grid-cols-1" : "",
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="flex gap-5 border-b border-grey-85 pb-3">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-14" />
            <Skeleton className="h-5 w-16" />
          </div>
          <LoadingState rows={5} />
        </div>
        {side && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4 rounded border border-grey-85 p-4">
              <Skeleton className="h-5 w-20" />
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 rounded border border-grey-85 p-4">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
