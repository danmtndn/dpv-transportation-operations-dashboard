import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { cookies } from "next/headers";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Operations Dashboard", template: "%s · Operations Dashboard" },
  description: "Transportation operations: trips, revenue and costs.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased ${theme === "system" ? "" : theme}`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
