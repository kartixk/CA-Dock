import type { Metadata } from "next";
import { DemoForm } from "./demo-form";

export const metadata: Metadata = { title: "Free demo | CAdock" };

export default function Page() {
  return <DemoForm />;
}
