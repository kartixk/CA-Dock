"use client";

import { ErrorState } from "@/components/ui/states";

export default function Error({ reset }: { reset: () => void }) {
  return <ErrorState message="This screen could not be loaded." onRetry={reset} />;
}
