import type { Metadata } from "next";
import { QueryProvider } from "@/lib/query";
import { UploadPage } from "./upload-page";

// The address is a secret: keep it out of search engines and referrer headers.
export const metadata: Metadata = {
  title: "Upload documents",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <QueryProvider>
      <UploadPage token={token} />
    </QueryProvider>
  );
}
