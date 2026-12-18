import type { Role } from "@/lib/auth/permissions";
import type { Theme } from "@/lib/theme";
import { BrandMark } from "./brand-mark";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";
import { ThemeToggle } from "./theme-toggle";

const ROLE_LABELS: Record<Role, string> = { admin: "Admin", viewer: "Viewer" };

export function AppHeader({ email, role, theme }: { email: string; role: Role | null; theme: Theme }) {
  return (
    <header className="bg-header text-header-text">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
        <BrandMark />
        <NavLinks />
        <div className="ml-auto flex items-center gap-2 text-sm">
          <span className="hidden text-header-muted md:inline">{email}</span>
          <span className="rounded-full border border-brand-green/50 px-2.5 py-0.5 text-xs font-semibold text-brand-green">
            {role ? ROLE_LABELS[role] : "No role"}
          </span>
          <ThemeToggle initial={theme} />
          <SignOutButton />
        </div>
      </div>
      <div className="glow-line" aria-hidden />
    </header>
  );
}
