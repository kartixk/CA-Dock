import Link from "next/link";

export default function NotFound() {
  return (
    <main className="p-6">
      <h1 className="mb-2 text-title">Page not found</h1>
      <Link href="/app" className="underline">
        Go to the app
      </Link>
    </main>
  );
}
