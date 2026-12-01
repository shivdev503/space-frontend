import Link from "next/link";
import { MapPin } from "lucide-react";

import { pgListingReactKey, resolvePgListingSlug } from "@/lib/pg-slug";
import { ColivingListingCard } from "@/modules/coliving/components/coliving-listing-card";
import { CoworkingCard } from "@/modules/coworking/components/coworking-card";
import type { CoworkingModel } from "@/types/coworking-workspace.model";
import type { PgDetail } from "@/types/pg.model";

/** "0.4 km away" / "2 km away". */
function formatDistance(km: number): string {
  const rounded = Math.max(0.1, Math.round(km * 10) / 10);
  return `${String(rounded).replace(/\.0$/, "")} km away`;
}

function DistanceTag({ km, areaName, onArea }: { km?: number; areaName: string; onArea?: boolean }) {
  if (km == null && !onArea) return null;
  return (
    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-600">
      <MapPin className="h-3.5 w-3.5 text-[color:var(--color-brand)]" aria-hidden />
      {onArea ? `On ${areaName}` : `${formatDistance(km ?? 0)} from ${areaName}`}
    </p>
  );
}

type Common = {
  areaName: string;
  cityName: string;
  /** `/coliving/gurgaon` or `/coworking/gurgaon`. */
  cityHref: string;
  distanceBySlug: Record<string, number>;
  /** Listings whose address names the area. */
  onAreaSlugs: string[];
  /** All listings within the radius (more than are shown). */
  total: number;
  radiusKm: number;
  /** "near": nearest to the area; "city": none near, popular ones in the city instead. */
  mode: "near" | "city";
};

function Heading({ noun, areaName, cityName, total, shown, radiusKm, mode }: Common & { noun: string; shown: number }) {
  if (mode === "city") {
    return (
      <div className="mb-6">
        <h2 className="font-display text-2xl text-ink sm:text-3xl">Popular {noun} in {cityName}</h2>
        <p className="mt-2 text-sm text-muted">
          No {noun} are listed within {radiusKm} km of {areaName} yet. These are popular options elsewhere in {cityName}.
        </p>
      </div>
    );
  }
  return (
    <div className="mb-6">
      <h2 className="font-display text-2xl text-ink sm:text-3xl">{noun[0].toUpperCase() + noun.slice(1)} near {areaName}</h2>
      <p className="mt-2 text-sm text-muted">
        {total > shown
          ? `${shown} of ${total} ${noun} on or within ${radiusKm} km of ${areaName}: those on ${areaName} first, then nearest first.`
          : `${total} ${noun} on or within ${radiusKm} km of ${areaName}, nearest first.`}
      </p>
    </div>
  );
}

function AllLink({ cityHref, cityName, noun }: { cityHref: string; cityName: string; noun: string }) {
  return (
    <p className="mt-8 text-center text-sm text-muted">
      <Link href={cityHref} className="font-medium text-[color:var(--color-brand)] underline">
        View all {noun} in {cityName}
      </Link>
    </p>
  );
}

export function NearbyPgsSection({ items, ...rest }: Common & { items: PgDetail[] }) {
  return (
    <div>
      <Heading {...rest} noun="PGs" shown={items.length} />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((pg, index) => (
          <div key={pgListingReactKey(pg, index)}>
            {rest.mode === "near" ? (
              <DistanceTag
                km={rest.distanceBySlug[resolvePgListingSlug(pg) ?? ""]}
                onArea={rest.onAreaSlugs.includes(resolvePgListingSlug(pg) ?? "")}
                areaName={rest.areaName}
              />
            ) : null}
            <ColivingListingCard pg={pg} priority={index === 0} />
          </div>
        ))}
      </div>
      <AllLink cityHref={rest.cityHref} cityName={rest.cityName} noun="PGs and coliving" />
    </div>
  );
}

export function NearbyWorkspacesSection({ items, ...rest }: Common & { items: CoworkingModel.WorkSpace[] }) {
  return (
    <div>
      <Heading {...rest} noun="coworking spaces" shown={items.length} />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((ws, index) => (
          <div key={ws.slug || index}>
            {rest.mode === "near" ? (
              <DistanceTag km={rest.distanceBySlug[ws.slug]} onArea={rest.onAreaSlugs.includes(ws.slug)} areaName={rest.areaName} />
            ) : null}
            <CoworkingCard workspace={ws} priority={index === 0} />
          </div>
        ))}
      </div>
      <AllLink cityHref={rest.cityHref} cityName={rest.cityName} noun="coworking spaces" />
    </div>
  );
}
