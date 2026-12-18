import { cn } from "@/lib/cn";

const SAMPLE = [
  { label: "Sales register", state: "done" },
  { label: "Purchase register", state: "done" },
  { label: "GSTR-2B download", state: "done" },
  { label: "Bank statement", state: "half" },
  { label: "ITC reconciliation", state: "todo" },
  { label: "GSTR-3B filed", state: "todo" },
] as const;

const STATE = { done: "Done", half: "In progress", todo: "Pending" };

/** A still of the product's own checklist, with sample data. */
function Sample() {
  return (
    <div aria-hidden className="w-full max-w-[420px] rounded border border-grey-50">
      <div className="flex items-baseline justify-between gap-3 border-b border-grey-50 px-4 py-3">
        <p className="font-semibold">GST monthly, Ravi Teja Traders</p>
        <p className="font-mono text-sm">3 / 6</p>
      </div>
      <ul>
        {SAMPLE.map((row) => (
          <li
            key={row.label}
            className="flex items-center gap-3 border-b border-grey-50 px-4 py-2 last:border-b-0"
          >
            <span className="relative size-3 shrink-0 border border-paper">
              {row.state !== "todo" && (
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 bg-paper",
                    row.state === "done" ? "w-full" : "w-1/2",
                  )}
                />
              )}
            </span>
            <span className="flex-1">{row.label}</span>
            <span className="text-xs text-grey-85">{STATE[row.state]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Frame for the signed-out screens: brand panel on the left, form on the right. */
export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <aside className="flex flex-col justify-between gap-10 bg-ink px-6 py-4 text-paper lg:p-12">
        <p className="flex items-center gap-2 text-lg font-semibold">
          <span className="flex size-7 items-center justify-center rounded border border-paper font-mono text-sm">
            C
          </span>
          CAdock
        </p>
        <div className="hidden flex-col gap-8 lg:flex">
          <p className="max-w-[420px] text-[28px] leading-tight font-semibold">
            Client work, documents and due dates for your firm.
          </p>
          <Sample />
        </div>
        <p className="hidden text-xs text-grey-85 lg:block">
          For Chartered Accountant firms in India
        </p>
      </aside>

      <section className="flex items-start px-6 py-10 lg:items-center lg:px-20">
        {/* Signed-out forms use taller controls than the dense tables inside the app. */}
        <div className="mx-auto flex w-full max-w-[380px] flex-col gap-5 lg:mx-0 [&_button[type=submit]]:h-11 [&_input]:h-11">
          <h1 className="text-[28px] leading-tight font-semibold">{title}</h1>
          {children}
        </div>
      </section>
    </main>
  );
}
