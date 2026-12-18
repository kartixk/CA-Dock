import { cn } from "@/lib/cn";

export function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-block rounded border border-ink px-1 text-label font-semibold tracking-wider whitespace-nowrap uppercase",
        className,
      )}
      {...props}
    />
  );
}

/** Status shown by shape plus text, never by colour alone. */
export function StatusSquare({
  state,
  label,
}: {
  state: "full" | "half" | "empty";
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className="relative size-2 shrink-0 border border-ink">
        {state !== "empty" && (
          <span
            className={cn(
              "absolute inset-y-0 left-0 bg-ink",
              state === "half" ? "w-1/2" : "w-full",
            )}
          />
        )}
      </span>
      {label}
    </span>
  );
}
