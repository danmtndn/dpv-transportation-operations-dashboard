import type { Role } from "@/lib/auth/permissions";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

const ROLE_LABELS: Record<Role, string> = { admin: "Admin", viewer: "Viewer" };

export function AppHeader({ email, role }: { email: string; role: Role | null }) {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <span className="font-semibold">Operations Dashboard</span>
        <NavLinks />
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden text-muted sm:inline">{email}</span>
          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold">
            {role ? ROLE_LABELS[role] : "No role"}
          </span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
