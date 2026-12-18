import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { getPageUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getPageUser()) redirect("/dashboard");

  return (
    <main className="flex flex-1 flex-col">
      <div className="network-bg bg-header [--network-ink:rgb(56_227_232/0.08)]">
        <div className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6">
          <BrandMark />
          <div className="rise-in mt-14 max-w-md">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-green">Welcome back</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-header-text">Sign in to manage trips</h1>
            <p className="mt-2 text-sm text-header-muted">Trips, revenue, operating costs and profit in one place.</p>
          </div>
        </div>
        <div className="glow-line" aria-hidden />
      </div>
      <div className="mx-auto -mt-16 w-full max-w-6xl flex-1 px-4 pb-12 sm:px-6">
        <section
          aria-label="Sign in"
          className="rise-in w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-card [--i:1]"
        >
          <LoginForm />
        </section>
      </div>
    </main>
  );
}
