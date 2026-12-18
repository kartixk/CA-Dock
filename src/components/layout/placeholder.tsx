import { EmptyState } from "@/components/ui/states";

export function Placeholder({
  title,
  screen,
  phase,
}: {
  title: string;
  screen: string;
  phase: number;
}) {
  return (
    <>
      <h1 className="mb-4 text-title">{title}</h1>
      <EmptyState message={`This screen (${screen}) is built in Phase ${phase}.`} />
    </>
  );
}
