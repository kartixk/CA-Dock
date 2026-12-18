import {
  Activity,
  Briefcase,
  CalendarDays,
  CircleCheckBig,
  ClipboardList,
  Clock,
  Gift,
  IndianRupee,
  LayoutDashboard,
  MessageSquare,
  Settings,
  UserCog,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import type { Role } from "@/lib/roles";

export type NavItem = { label: string; href: Route; icon: LucideIcon; roles: Role[] };

const ALL: Role[] = ["ADMIN", "MANAGER", "STAFF"];
const ADMIN: Role[] = ["ADMIN"];

export const MAIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/app", icon: LayoutDashboard, roles: ["ADMIN", "MANAGER"] },
  { label: "My work", href: "/app/my-work", icon: ClipboardList, roles: ALL },
  { label: "Projects", href: "/app/projects", icon: Briefcase, roles: ALL },
  { label: "Tasks", href: "/app/tasks", icon: CircleCheckBig, roles: ALL },
  { label: "Chat", href: "/app/chat", icon: MessageSquare, roles: ALL },
  { label: "Deadlines", href: "/app/deadlines", icon: CalendarDays, roles: ALL },
];

export const OWNER_NAV: NavItem[] = [
  { label: "Attendance", href: "/app/owner/attendance", icon: Clock, roles: ADMIN },
  { label: "Activity", href: "/app/owner/activity", icon: Activity, roles: ADMIN },
  { label: "Payroll", href: "/app/owner/payroll", icon: Wallet, roles: ADMIN },
  { label: "Finance", href: "/app/owner/finance", icon: IndianRupee, roles: ADMIN },
  { label: "Team", href: "/app/owner/team", icon: UserCog, roles: ADMIN },
  { label: "Referrals", href: "/app/owner/referrals", icon: Gift, roles: ADMIN },
  { label: "Settings", href: "/app/owner/settings", icon: Settings, roles: ADMIN },
];
