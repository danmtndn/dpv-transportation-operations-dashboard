import { MapPin } from "lucide-react";

/** App name with a map-pin mark, for the dark header bands. */
export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-green/15 ring-1 ring-brand-green/40">
        <MapPin aria-hidden className="size-4 text-brand-green" />
      </span>
      <span className="text-sm font-semibold leading-tight text-header-text">Transportation Operations</span>
    </span>
  );
}
