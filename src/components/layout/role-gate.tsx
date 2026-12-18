"use client";

import { notFound } from "next/navigation";
import { useMe } from "@/lib/me";
import type { Role } from "@/lib/roles";

/** Shows its children only to these roles; anyone else gets the "not found" page. */
export function RoleGate({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  if (!roles.includes(useMe().role)) notFound();
  return children;
}
