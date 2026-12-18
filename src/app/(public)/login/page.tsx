import { redirect } from "next/navigation";
import { getSession } from "@/lib/current-user";
import { homeFor } from "@/lib/roles";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getSession();
  if (user) redirect(homeFor(user.role, user.onboarded));
  return <LoginForm />;
}
