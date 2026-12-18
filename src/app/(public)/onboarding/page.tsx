import { redirect } from "next/navigation";
import { requireRole, serverGet } from "@/lib/current-user";
import { Wizard, type OnboardingData } from "./wizard";

export default async function OnboardingPage() {
  const user = await requireRole("ADMIN");
  if (user.onboarded) redirect("/app");
  const data = await serverGet<OnboardingData>("/onboarding");
  if (!data) redirect("/login");
  return <Wizard data={data} />;
}
