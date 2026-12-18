"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { authClient } from "@/lib/auth/client";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    if (error) {
      setPending(false);
      setError(error.status === 429 ? "Too many sign-in attempts. Wait a while and try again." : "Email or password is incorrect.");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  // method="post": if the form is submitted before React hydrates, the
  // browser must not put the password in the URL (history, server logs).
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4" noValidate>
      <InputField id="email" label="Email" type="email" autoComplete="username" required />
      <InputField id="password" label="Password" type="password" autoComplete="current-password" required />
      {error && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
