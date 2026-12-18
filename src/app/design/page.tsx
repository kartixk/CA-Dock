import Link from "next/link";
import { notFound } from "next/navigation";
import { Showcase } from "./showcase";

export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="flex max-w-[1200px] flex-col gap-8 p-6">
      <div>
        <h1 className="mb-2 text-title">Design system</h1>
        <p className="text-grey-50">
          Development only. To open the app as a role,{" "}
          <Link href="/login" className="underline">
            log in
          </Link>
          .
        </p>
      </div>
      <Showcase />
    </main>
  );
}
