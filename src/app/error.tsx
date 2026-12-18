"use client";

import { ErrorState } from "@/components/ui/states";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="max-w-[640px] p-6">
      <ErrorState message="The server could not be reached." onRetry={reset} />
    </main>
  );
}
