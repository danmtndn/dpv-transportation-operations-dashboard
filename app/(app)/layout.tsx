import { cookies } from "next/headers";
import { AppFooter } from "@/components/app-footer";
import { AppHeader } from "@/components/app-header";
import { requirePageUser } from "@/lib/auth/session";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requirePageUser();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <>
      <AppHeader email={user.email} role={user.role} theme={theme} />
      <main className="network-bg w-full flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">{children}</div>
      </main>
      <AppFooter />
    </>
  );
}
