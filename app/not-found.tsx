import Link from "next/link";
import { connection } from "next/server";
import { Card } from "@/components/ui/card";

// Rendered per request (not prerendered) so Next can stamp the CSP nonce from
// proxy.ts onto its scripts; a static 404 would have its scripts blocked.
export default async function NotFound() {
  await connection();
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-sm space-y-3 text-center">
        <p className="text-sm font-semibold text-muted">404</p>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <Link href="/dashboard" className="text-sm font-medium text-accent hover:underline">
          Back to the dashboard
        </Link>
      </Card>
    </main>
  );
}
