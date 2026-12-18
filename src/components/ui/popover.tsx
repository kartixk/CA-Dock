"use client";

import { Popover as Radix } from "radix-ui";
import { cn } from "@/lib/cn";

export const Popover = Radix.Root;
export const PopoverTrigger = Radix.Trigger;
export const PopoverClose = Radix.Close;

export function PopoverContent({
  className,
  align = "start",
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof Radix.Content>) {
  return (
    <Radix.Portal>
      <Radix.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-40 w-[380px] max-w-[calc(100vw-24px)] rounded border border-ink bg-paper p-4 shadow-line outline-none",
          className,
        )}
        {...props}
      />
    </Radix.Portal>
  );
}
