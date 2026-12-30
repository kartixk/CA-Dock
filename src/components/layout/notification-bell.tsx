"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api, BACKGROUND } from "@/lib/api";
import { showDateTime } from "@/lib/work";

type Item = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};
type Data = { items: Item[]; unread: number };

/** The bell in the top bar. The count is re-read every 30 seconds; the list when opened. */
export function NotificationBell() {
  const router = useRouter();
  const queries = useQueryClient();
  const [open, setOpen] = useState(false);
  const count = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => api<{ unread: number }>("/notifications/unread", "GET", undefined, BACKGROUND),
    refetchInterval: 30_000,
  });
  const list = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: () => api<Data>("/notifications"),
    enabled: open,
  });
  const unread = count.data?.unread ?? 0;
  const refresh = () => queries.invalidateQueries({ queryKey: ["notifications"] });

  async function go(n: Item) {
    setOpen(false);
    if (!n.readAt) await api(`/notifications/${n.id}/read`, "POST").catch(() => undefined);
    void refresh();
    if (n.link) router.push(n.link as never);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="relative size-8 justify-center px-0"
          aria-label={`Notifications, ${unread} unread`}
        >
          <Bell size={16} strokeWidth={1.5} />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded bg-ink px-1 font-mono text-[10px] leading-4 text-paper">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-grey-85 px-3 py-2">
          <span className="font-semibold">Notifications</span>
          <button
            type="button"
            disabled={unread === 0}
            className="text-xs underline disabled:text-grey-50 disabled:no-underline"
            onClick={async () => {
              await api("/notifications/read-all", "POST");
              void refresh();
            }}
          >
            Mark all read
          </button>
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {!list.data && <li className="px-3 py-3 text-grey-50">Loading</li>}
          {list.data?.items.length === 0 && (
            <li className="px-3 py-3 text-grey-50">Nothing yet.</li>
          )}
          {list.data?.items.map((n) => (
            <li key={n.id} className="border-b border-grey-85 last:border-b-0">
              <button
                type="button"
                onClick={() => void go(n)}
                className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-grey-95"
              >
                <span className={n.readAt ? "text-grey-50" : "font-semibold"}>{n.title}</span>
                {n.body && <span className="truncate text-xs text-grey-50">{n.body}</span>}
                <span className="font-mono text-xs text-grey-50">{showDateTime(n.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
