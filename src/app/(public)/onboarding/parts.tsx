import { cn } from "@/lib/cn";

/** One bordered panel per step: sections on top, the action bar at the bottom. */
export function StepForm({
  onSubmit,
  actions,
  children,
  noValidate = true,
}: {
  onSubmit: (e: React.FormEvent) => void;
  actions: React.ReactNode;
  children: React.ReactNode;
  noValidate?: boolean;
}) {
  return (
    <form
      onSubmit={onSubmit}
      noValidate={noValidate}
      className="flex flex-col rounded border border-grey-85"
    >
      <div className="flex flex-col">{children}</div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-grey-85 bg-grey-95 px-4 py-3 sm:px-5">
        <p className="text-xs text-grey-50">Saved when you continue.</p>
        <div className="flex gap-2">{actions}</div>
      </div>
    </form>
  );
}

/** A titled block inside the panel, separated from the next by a hairline. */
export function Section({
  title,
  note,
  className,
  children,
}: {
  title: string;
  note?: string;
  /** Grid columns for the fields; two on tablets by default. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-b border-grey-85 px-4 py-4 last:border-b-0 sm:px-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-label font-semibold tracking-wider uppercase">{title}</h2>
        {note && <p className="text-sm text-grey-50">{note}</p>}
      </div>
      <div className={cn("grid gap-4 sm:grid-cols-2", className)}>{children}</div>
    </section>
  );
}
