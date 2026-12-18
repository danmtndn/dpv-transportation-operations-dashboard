import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { getPageUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getPageUser()) redirect("/dashboard");

  return (
    <main className="network-bg flex min-h-dvh flex-1 flex-col items-center justify-center bg-header px-4 py-10 [--network-ink:rgb(56_227_232/0.08)]">
      <div className="rise-in w-full max-w-sm">
        <div className="flex justify-center">
          <BrandMark />
        </div>
        <section
          aria-labelledby="sign-in-title"
          className="mt-6 overflow-hidden rounded-xl border border-border bg-surface shadow-card"
        >
          <div className="glow-line" aria-hidden />
          <div className="p-6 sm:p-8">
            <h1 id="sign-in-title" className="text-2xl font-bold tracking-tight">
              Sign in
            </h1>
            <p className="mt-1 text-sm text-muted text-pretty">Use the account your administrator gave you.</p>
            <div className="mt-6">
              <LoginForm />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
