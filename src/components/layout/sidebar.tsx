"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { MAIN_NAV, OWNER_NAV, type NavItem } from "./nav";

export function Sidebar({
  firmName,
  userName,
  role,
  unreadChat = 0,
  className,
}: {
  firmName: string;
  userName: string;
  role: Role;
  unreadChat?: number;
  className?: string;
}) {
  const pathname = usePathname();
  const allowed = (items: NavItem[]) => items.filter((i) => i.roles.includes(role));
  const owner = allowed(OWNER_NAV);

  const link = ({ label, href, icon: Icon }: NavItem) => {
    const active = href === "/app" ? pathname === href : pathname.startsWith(href);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex h-9 items-center gap-2 border-l-2 border-transparent px-3 hover:bg-grey-95",
            active && "border-ink bg-grey-95 font-semibold",
          )}
        >
          <Icon size={16} strokeWidth={1.5} />
          {label}
          {href === "/app/chat" && unreadChat > 0 && (
            <span className="ml-auto font-mono text-xs">{unreadChat}</span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <nav
      aria-label="Main"
      className={cn(
        "sticky top-0 flex h-screen w-[220px] shrink-0 flex-col overflow-auto border-r border-grey-85",
        className,
      )}
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-grey-85 px-3">
        <p className="max-w-[55%] shrink-0 truncate font-semibold">{firmName}</p>
        <p className="min-w-0 truncate text-xs text-grey-50">
          {userName}, {ROLE_LABEL[role]}
        </p>
      </div>
      <p className="px-3 pt-3 text-label font-semibold tracking-wider text-grey-50 uppercase">
        Main
      </p>
      <ul className="py-2">{allowed(MAIN_NAV).map(link)}</ul>
      {owner.length > 0 && (
        <>
          <p className="border-t border-grey-85 px-3 pt-3 text-label font-semibold tracking-wider text-grey-50 uppercase">
            Owner
          </p>
          <ul className="py-2">{owner.map(link)}</ul>
        </>
      )}
    </nav>
  );
}
