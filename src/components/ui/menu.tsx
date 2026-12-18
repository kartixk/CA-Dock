"use client";

import { DropdownMenu as Radix } from "radix-ui";
import { cn } from "@/lib/cn";

export const Menu = Radix.Root;
export const MenuTrigger = Radix.Trigger;

export function MenuContent({ className, ...props }: React.ComponentProps<typeof Radix.Content>) {
  return (
    <Radix.Portal>
      <Radix.Content
        align="end"
        sideOffset={4}
        className={cn("z-50 min-w-40 rounded border border-ink bg-paper shadow-line", className)}
        {...props}
      />
    </Radix.Portal>
  );
}

export function MenuItem({ className, ...props }: React.ComponentProps<typeof Radix.Item>) {
  return (
    <Radix.Item
      className={cn(
        "flex h-9 cursor-pointer items-center px-3 outline-none data-highlighted:bg-grey-95",
        className,
      )}
      {...props}
    />
  );
}
