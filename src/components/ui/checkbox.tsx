"use client";

import { Check } from "lucide-react";
import { Checkbox as Radix } from "radix-ui";
import { cn } from "@/lib/cn";

export function Checkbox({ className, ...props }: React.ComponentProps<typeof Radix.Root>) {
  return (
    <Radix.Root
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded border border-ink bg-paper disabled:cursor-not-allowed disabled:border-grey-50 data-[state=checked]:bg-ink data-[state=checked]:text-paper disabled:data-[state=checked]:bg-grey-50",
        className,
      )}
      {...props}
    >
      <Radix.Indicator>
        <Check size={12} strokeWidth={3} />
      </Radix.Indicator>
    </Radix.Root>
  );
}
