import { cn } from "@/lib/cn";

/** An on/off setting. Black when on; the text label next to it says what it does. */
export function Switch({
  on,
  label,
  busy,
  onChange,
}: {
  on: boolean;
  label: string;
  busy?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-5 w-9 shrink-0 rounded border disabled:opacity-50",
        on ? "border-ink bg-ink" : "border-grey-50 bg-paper",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-3 rounded-sm transition-[left]",
          on ? "left-[18px] bg-paper" : "left-0.5 bg-grey-50",
        )}
      />
    </button>
  );
}
