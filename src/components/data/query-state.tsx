import { ErrorState, LoadingState } from "@/components/ui/states";
import { messageOf } from "@/lib/api";

/** Loading and error states for a query. Render the data only when it returns null. */
export function queryState(
  query: {
    data: unknown;
    error: unknown;
    refetch: () => void;
  },
  skeleton?: React.ReactNode,
): React.ReactNode | null {
  if (query.data !== undefined) return null;
  if (query.error) {
    return <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />;
  }
  return skeleton ?? <LoadingState />;
}
