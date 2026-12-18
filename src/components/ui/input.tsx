"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

export const controlClass =
  "w-full rounded border border-grey-85 bg-paper px-2 text-base placeholder:text-grey-50 focus:border-ink focus:outline-2 focus:outline-offset-0 focus:outline-ink disabled:bg-grey-95 disabled:text-grey-50 aria-invalid:border-error";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(controlClass, "h-9", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(controlClass, "min-h-20 py-2", className)} {...props} />;
}

type ControlProps = { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string };

/** Label above, helper or error text below. */
export function Field({
  label,
  helper,
  error,
  children,
}: {
  label: string;
  helper?: string;
  error?: string;
  children: (control: ControlProps) => React.ReactNode;
}) {
  const id = useId();
  const note = error ?? helper;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cn("text-xs", error ? "text-error" : "text-grey-50")}>
          {note}
        </p>
      )}
    </div>
  );
}
