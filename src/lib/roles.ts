export type Role = "ADMIN" | "MANAGER" | "STAFF";

export const ROLES: Role[] = ["ADMIN", "MANAGER", "STAFF"];
export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  STAFF: "Staff",
};

/** Where each role lands after signing in (PRD S03). A new firm's admin finishes setup first. */
export function homeFor(role: Role, onboarded: boolean) {
  if (role === "STAFF") return "/app/my-work";
  return role === "ADMIN" && !onboarded ? "/onboarding" : "/app";
}
