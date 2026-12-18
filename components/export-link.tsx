import { Download } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

/** Download link for the CSV export, styled as a secondary button. */
export function ExportLink({ href }: { href: string }) {
  return (
    <a href={href} download className={buttonClass("secondary")}>
      <Download aria-hidden className="size-4" /> Export CSV
    </a>
  );
}
