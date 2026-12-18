import type { Metadata } from "next";
import { QueryProvider } from "@/lib/query";
import { Console } from "./console";

// Never linked from the firm app, and kept out of search engines.
export const metadata: Metadata = {
  title: "Platform console",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <QueryProvider>
      <Console />
    </QueryProvider>
  );
}
