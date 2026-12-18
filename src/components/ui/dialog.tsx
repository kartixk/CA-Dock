"use client";

import { X } from "lucide-react";
import { Dialog as Radix } from "radix-ui";
import { cn } from "@/lib/cn";
import { Button } from "./button";

type Props = {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
};

function Panel({
  trigger,
  title,
  description,
  open,
  onOpenChange,
  children,
  className,
}: Props & { className: string }) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Trigger asChild>{trigger}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <Radix.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "fixed z-50 flex flex-col border border-ink bg-paper shadow-line",
            className,
          )}
        >
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-grey-85 px-4">
            <Radix.Title className="text-md font-semibold">{title}</Radix.Title>
            <Radix.Close aria-label="Close">
              <X size={16} strokeWidth={1.5} />
            </Radix.Close>
          </div>
          <div className="flex flex-col gap-4 overflow-auto p-4">
            {description && <Radix.Description>{description}</Radix.Description>}
            {children}
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

export const DialogClose = Radix.Close;

export function Modal(props: Props) {
  return (
    <Panel
      {...props}
      className="top-1/2 left-1/2 max-h-[90vh] w-[560px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded"
    />
  );
}

export function Drawer({ width = 440, ...props }: Props & { width?: 360 | 440 }) {
  return (
    <Panel
      {...props}
      className={cn("top-0 right-0 bottom-0 max-w-full", width === 360 ? "w-[360px]" : "w-[440px]")}
    />
  );
}

/** Confirm step required before every destructive action. */
export function ConfirmDialog({
  confirmLabel,
  onConfirm,
  ...props
}: Omit<Props, "children"> & { confirmLabel: string; onConfirm: () => void }) {
  return (
    <Modal {...props}>
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button variant="secondary">Cancel</Button>
        </DialogClose>
        <DialogClose asChild>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </DialogClose>
      </div>
    </Modal>
  );
}
