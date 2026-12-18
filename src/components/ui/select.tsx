"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select as Radix } from "radix-ui";
import { cn } from "@/lib/cn";
import { controlClass } from "./input";

type Props = React.ComponentProps<typeof Radix.Root> & {
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

export function Select({ options, placeholder = "Select", className, ...props }: Props) {
  const { id, ...root } = props;
  return (
    <Radix.Root {...root}>
      <Radix.Trigger
        id={id}
        aria-label={props["aria-label"]}
        aria-invalid={props["aria-invalid"]}
        aria-describedby={props["aria-describedby"]}
        className={cn(
          controlClass,
          "flex h-9 items-center justify-between gap-2 text-left data-placeholder:text-grey-50",
          className,
        )}
      >
        <Radix.Value placeholder={placeholder} />
        <Radix.Icon>
          <ChevronDown size={16} strokeWidth={1.5} />
        </Radix.Icon>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          position="popper"
          sideOffset={2}
          className="z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-auto rounded border border-ink bg-paper shadow-line"
        >
          <Radix.Viewport>
            {options.map((o) => (
              <Radix.Item
                key={o.value}
                value={o.value}
                className="flex h-9 cursor-pointer items-center justify-between gap-4 px-2 outline-none data-highlighted:bg-grey-95"
              >
                <Radix.ItemText>{o.label}</Radix.ItemText>
                <Radix.ItemIndicator>
                  <Check size={16} strokeWidth={1.5} />
                </Radix.ItemIndicator>
              </Radix.Item>
            ))}
          </Radix.Viewport>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
