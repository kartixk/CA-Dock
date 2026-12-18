"use client";

import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { ACCEPT } from "@/lib/upload";

type Item = { id: number; file: File; percent: number; error?: string };
let nextId = 0;

/** Pick or drop files; each shows its own progress and can be retried. */
export function Uploader({
  label,
  ariaLabel,
  icon,
  align = "start",
  upload,
  onDone,
  dropZone,
}: {
  label: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
  align?: "start" | "end";
  upload: (file: File, onProgress: (percent: number) => void) => Promise<void>;
  onDone: () => void;
  dropZone?: boolean;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const patch = (id: number, change: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...change } : i)));

  async function run({ id, file }: Item) {
    patch(id, { error: undefined, percent: 0 });
    try {
      await upload(file, (percent) => patch(id, { percent }));
      setItems((list) => list.filter((i) => i.id !== id));
      onDone();
    } catch (error) {
      patch(id, {
        error: error instanceof ApiError || error instanceof Error ? error.message : "Failed",
      });
    }
  }

  function add(files: FileList | null) {
    const added = Array.from(files ?? []).map((file) => ({ id: nextId++, file, percent: 0 }));
    setItems((list) => [...list, ...added]);
    added.forEach(run);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        dropZone && "rounded border border-dashed border-ink p-3",
      )}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(e.dataTransfer.files);
      }}
    >
      <label
        className={cn(
          buttonVariants({ variant: "secondary" }),
          "cursor-pointer",
          align === "end" ? "self-end" : "self-start",
        )}
      >
        {icon}
        <span>{label}</span>
        <input
          type="file"
          multiple
          accept={ACCEPT}
          aria-label={ariaLabel ?? label}
          className="sr-only"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {items.map((item) => (
        <div key={item.id} className="text-sm">
          <p className="truncate font-mono">{item.file.name}</p>
          {item.error ? (
            <p role="alert" className="text-error">
              {item.error}{" "}
              <Button variant="ghost" className="h-auto px-0 underline" onClick={() => run(item)}>
                Retry
              </Button>
            </p>
          ) : (
            <div
              role="progressbar"
              aria-label={`Uploading ${item.file.name}`}
              aria-valuenow={item.percent}
              className="h-1 w-full bg-grey-85"
            >
              <div className="h-full bg-ink" style={{ width: `${item.percent}%` }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
