import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { Card } from "@/components/ui/card";
import { getPageUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "No access" };

// Signed in, but the account's role grants no permissions.
export default async function NoAccessPage() {
  const user = await getPageUser();
  if (!user) redirect("/login");
  if (user.role) redirect("/dashboard");

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-sm space-y-3 text-center">
        <h1 className="text-xl font-semibold">No access</h1>
        <p className="text-sm text-muted">
          Your account ({user.email}) does not have a role yet. Ask an administrator to assign one.
        </p>
        <SignOutButton />
      </Card>
    </main>
  );
}
