import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/current-user";

/** Runs once when the app is opened. Moving between pages does not ask the server again. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user.role === "ADMIN" && !user.onboarded) redirect("/onboarding");
  return <AppShell initial={user}>{children}</AppShell>;
}
