"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            // Shown from memory at once, and read again in the background if older than 5 seconds.
            staleTime: 5_000,
            gcTime: 10 * 60_000,
            // A request that has only failed is not repeated just because the tab came back:
            // repeating it shows "loading" and throws away what was typed on that screen
            // (login code, authenticator step, upload PIN).
            refetchOnWindowFocus: (query) => query.state.status !== "error",
            refetchOnReconnect: (query) => query.state.status !== "error",
          },
        },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** The value, once it has stopped changing. Used for search boxes. */
export function useDebounced<T>(value: T, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
