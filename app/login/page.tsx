import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { getPageUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@dpv-demo.test" },
  { role: "Viewer", email: "viewer@dpv-demo.test" },
];

export default async function LoginPage() {
  if (await getPageUser()) redirect("/dashboard");
  const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO_LOGINS === "true";

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-4">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-accent">Transportation</p>
          <h1 className="text-2xl font-semibold">Operations Dashboard</h1>
        </div>
        <Card>
          <LoginForm />
        </Card>
        {showDemo && (
          <Card className="text-sm">
            <h2 className="font-semibold">Demo accounts</h2>
            <p className="mt-1 text-muted">Passwords are in the README and .env.example.</p>
            <ul className="mt-2 space-y-1">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.email}>
                  <span className="font-medium">{account.role}:</span>{" "}
                  <code className="text-muted">{account.email}</code>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </main>
  );
}
