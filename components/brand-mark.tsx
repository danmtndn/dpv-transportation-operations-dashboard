import { MapPin } from "lucide-react";

/** App name with a map-pin mark, for the dark header bands. */
export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-full bg-brand-green/15 ring-1 ring-brand-green/40">
        <MapPin aria-hidden className="size-4 text-brand-green" />
      </span>
      <span className="leading-tight">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-glow">Transportation</span>
        <span className="block text-sm font-semibold text-header-text">Operations Dashboard</span>
      </span>
    </span>
  );
}
