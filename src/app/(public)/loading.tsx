import { LoadingState } from "@/components/ui/states";

export default function Loading() {
  return (
    <main className="max-w-[640px] p-6">
      <LoadingState rows={4} />
    </main>
  );
}
