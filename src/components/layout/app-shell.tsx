"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { totalUnread, useChannels } from "@/lib/chat";
import { QueryProvider } from "@/lib/query";
import { MeProvider, useMe, type Me } from "@/lib/me";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";

function Shell({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const unread = totalUnread(useChannels().data);
  const mustOnboard = me.role === "ADMIN" && !me.onboarded;
  useEffect(() => {
    if (mustOnboard) router.replace("/onboarding");
  }, [mustOnboard, router]);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        firmName={me.firmName}
        userName={me.name}
        role={me.role}
        unreadChat={unread}
        className="max-md:hidden"
      />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <TopBar
          userName={me.name}
          role={me.role}
          nav={
            <Sidebar
              firmName={me.firmName}
              userName={me.name}
              role={me.role}
              unreadChat={unread}
              className="h-full w-full border-r-0"
            />
          }
        />
        <main className="flex w-full max-w-[1800px] flex-1 flex-col p-6">{children}</main>
      </div>
    </div>
  );
}

/** Everything inside /app: data cache, the current user, the side menu and top bar. */
export function AppShell({ initial, children }: { initial: Me; children: React.ReactNode }) {
  return (
    <QueryProvider>
      <MeProvider initial={initial}>
        <Shell>{children}</Shell>
      </MeProvider>
    </QueryProvider>
  );
}
