"use client";

import { ChevronDown, Menu as MenuIcon, Plus, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GlobalSearch } from "@/components/layout/global-search";
import { NotificationBell } from "@/components/layout/notification-bell";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { api, messageOf } from "@/lib/api";
import type { Role } from "@/lib/roles";
import { MAIN_NAV, OWNER_NAV } from "./nav";

const EXTRA: Record<string, string> = {
  "/app/review": "Review queue",
  "/app/profile": "Profile",
};

/** The section the page belongs to, shown at the left of the top bar. */
function titleOf(pathname: string) {
  const extra = Object.entries(EXTRA).find(([href]) => pathname.startsWith(href));
  if (extra) return extra[1];
  const match = [...MAIN_NAV, ...OWNER_NAV]
    .filter((i) => (i.href === "/app" ? pathname === "/app" : pathname.startsWith(i.href)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (match) return match.label;
  return pathname.startsWith("/app/clients") ? "Projects" : "";
}

export function TopBar({
  userName,
  role,
  nav,
}: {
  userName: string;
  role: Role;
  /** The side menu, shown as a drawer on narrow screens. */
  nav?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // Open for one address only, so moving to another page closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const drawer = openAt === pathname;
  const setDrawer = (open: boolean) => setOpenAt(open ? pathname : null);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);
  const toast = useToast();

  async function logout() {
    try {
      await api("/auth/logout", "POST");
      window.location.assign("/login");
    } catch (error) {
      toast(messageOf(error));
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-grey-85 bg-paper px-6 max-md:px-3">
      {nav && (
        <>
          <Button
            variant="ghost"
            aria-label="Open menu"
            className="h-8 px-2 md:hidden"
            onClick={() => setDrawer(true)}
          >
            <MenuIcon size={16} strokeWidth={1.5} />
          </Button>
          {drawer && (
            <div className="fixed inset-0 z-40 md:hidden">
              <button
                type="button"
                aria-label="Close menu"
                className="absolute inset-0 bg-ink/40"
                onClick={() => setDrawer(false)}
              />
              <div className="relative h-full w-[260px] max-w-[85vw] bg-paper">
                <Button
                  variant="ghost"
                  aria-label="Close menu"
                  className="absolute top-2 right-2 h-8 px-2"
                  onClick={() => setDrawer(false)}
                >
                  <X size={16} strokeWidth={1.5} />
                </Button>
                {nav}
              </div>
            </div>
          )}
        </>
      )}
      <p aria-hidden className="min-w-0 truncate text-title">
        {titleOf(pathname)}
      </p>
      <div className="ml-auto flex items-center gap-2">
        <div className="w-64 max-lg:w-48 max-sm:w-32">
          <GlobalSearch />
        </div>
        {role !== "STAFF" && (
          <Menu>
            <MenuTrigger asChild>
              <Button variant="secondary" className="h-8">
                <Plus size={16} strokeWidth={1.5} />
                New
              </Button>
            </MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={() => router.push("/app/projects/new")}>Project</MenuItem>
              <MenuItem onSelect={() => router.push("/app/tasks?new=1")}>Task</MenuItem>
            </MenuContent>
          </Menu>
        )}
        <NotificationBell />
        <Menu>
          <MenuTrigger asChild>
            <Button variant="ghost" className="h-8">
              {userName}
              <ChevronDown size={16} strokeWidth={1.5} />
            </Button>
          </MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => router.push("/app/profile")}>Profile</MenuItem>
            <MenuItem onSelect={logout}>Log out</MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </header>
  );
}
