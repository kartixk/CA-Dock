import { RoleGate } from "@/components/layout/role-gate";

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return <RoleGate roles={["ADMIN"]}>{children}</RoleGate>;
}
