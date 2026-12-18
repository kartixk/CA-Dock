import { redirect } from "next/navigation";

// The public landing page (S01) is built in Phase 10.
export default function Home() {
  redirect("/app");
}
