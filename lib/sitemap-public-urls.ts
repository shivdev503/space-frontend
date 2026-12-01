import { cachedLoader } from "@/lib/cached-loader";
import type { SitemapIndexEntry, SitemapUrlEntry } from "@/lib/sitemap-xml";
import { slugifyPgName } from "@/lib/pg-slug";
import { verticalPath } from "@/lib/vertical-path";
import { NON_OPERATOR_BRAND_SLUGS } from "@/services/brand-api";
import { loadBuildings } from "@/services/building-api";
import { canonicalCoworkingCitySlug, getCatalogCityIdBySlug } from "@/services/catalog-city-id";
import { AVAILABLE_CITY_VIRTUAL_OFFICE } from "@/services/cities-data";
import { resolveAppUrl } from "@/services/env-config";
import { getColivingLocationPageContent, loadColivingLocalityPgs } from "@/services/coliving-location";
import { getVerticalLocationPageContent } from "@/services/coworking-api";
import { colivingLocalityInIndex, coworkingLocalityInIndex } from "@/services/locality-index-check";
import { loadMicroLocationsByCitySpaceType, slugifyMicroLocationName } from "@/services/location-api";
import { NEARBY_MIN_FOR_INDEX, countNearbyInIndex, localityPoint } from "@/services/nearby-listings";
import { EMPTY_CITY_PAGE_FILTERS, getCityPageData } from "@/services/mock-db";
import {
  citySlugOf,
  type InventorySpace,
  loadColivingInventory,
  loadCoworkingInventory,
  loadManagedOfficeInventory,
  loadVirtualOfficeInventory,
} from "@/services/sitemap-inventory";
import type { SpaceVertical } from "@/types";

/** Locality pages are listed only where this many live listings exist (thin pages stay out). */
export const MIN_LISTINGS_FOR_LOCALITY_PAGE = 3;

function baseOrigin(): string {
  return resolveAppUrl().replace(/\/$/, "");
}

export function toAbsoluteUrl(pathname: string): string {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${baseOrigin()}${path}`;
}

/** True when `/{vertical}/{slug}` renders a city page (same check the route uses). */
function isCityPage(vertical: SpaceVertical, citySlug: string): boolean {
  return getCityPageData(vertical, citySlug, EMPTY_CITY_PAGE_FILTERS) != null;
}

/**
 * PG city names → the city page that lists them. The PG API matches `city` by substring,
 * so `/coliving/delhi` includes "New Delhi" and `/coliving/mumbai` includes "Navi Mumbai".
 */
function cityUrl(vertical: SpaceVertical, citySlug: string): string {
  return toAbsoluteUrl(`/${verticalPath(vertical)}/${encodeURIComponent(citySlug)}`);
}

/** Latest `updatedAt` among items, if any carries one. */
function latest(items: InventorySpace[]): Date | undefined {
  let best: Date | undefined;
  for (const item of items) {
    if (item.updatedAt && (!best || item.updatedAt > best)) best = item.updatedAt;
  }
  return best;
}

function sortByLoc(entries: SitemapUrlEntry[]): SitemapUrlEntry[] {
  const byLoc = new Map<string, SitemapUrlEntry>();
  for (const entry of entries) {
    const prev = byLoc.get(entry.loc);
    if (!prev || (entry.lastmod && (!prev.lastmod || entry.lastmod > prev.lastmod))) {
      byLoc.set(entry.loc, entry);
    }
  }
  return Array.from(byLoc.values()).sort((a, b) => a.loc.localeCompare(b.loc));
}

/** `/sitemap/main-pages-sitemap.xml` — homepage, vertical hubs and evergreen pages. */
export function buildMainPagesSitemapEntries(): SitemapUrlEntry[] {
  const b = baseOrigin();
  return [
    { loc: `${b}/`, changefreq: "daily", priority: 1 },
    { loc: `${b}/coworking`, changefreq: "weekly", priority: 0.8 },
    { loc: `${b}/virtual-office`, changefreq: "weekly", priority: 0.8 },
    { loc: `${b}/managed-office`, changefreq: "weekly", priority: 0.8 },
    { loc: `${b}/coliving`, changefreq: "weekly", priority: 0.8 },
    { loc: `${b}/list-your-space`, changefreq: "monthly", priority: 0.5 },
    { loc: `${b}/about-us`, changefreq: "monthly", priority: 0.5 },
    { loc: `${b}/contact`, changefreq: "monthly", priority: 0.4 },
    { loc: `${b}/privacy-policy`, changefreq: "yearly", priority: 0.2 },
    { loc: `${b}/terms`, changefreq: "yearly", priority: 0.2 },
    { loc: `${b}/refund-policy`, changefreq: "yearly", priority: 0.2 },
  ];
}

/** Main pages plus one `/brand/{slug}` page per operator with live coworking centres. */
export async function collectMainPagesSitemapEntries(): Promise<SitemapUrlEntry[]> {
  const byBrand = new Map<string, InventorySpace[]>();
  for (const item of await loadCoworkingInventory()) {
    const brand = item.brandSlug?.toLowerCase();
    if (!brand || NON_OPERATOR_BRAND_SLUGS.has(brand)) continue;
    const list = byBrand.get(brand) ?? [];
    list.push(item);
    byBrand.set(brand, list);
  }
  const brandEntries: SitemapUrlEntry[] = Array.from(byBrand, ([brand, list]) => ({
    loc: toAbsoluteUrl(`/brand/${encodeURIComponent(brand)}`),
    lastmod: latest(list),
  }));
  return [...buildMainPagesSitemapEntries(), ...sortByLoc(brandEntries)];
}

/** Root `/sitemap.xml` — sitemap index (child documents under `/sitemap/`). */
export function buildRootSitemapIndexEntries(): SitemapIndexEntry[] {
  const b = baseOrigin();
  return [
    { loc: `${b}/sitemap/main-pages-sitemap.xml` },
    { loc: `${b}/sitemap/city-pages-sitemap.xml` },
    { loc: `${b}/sitemap/locality-pages-sitemap.xml` },
    { loc: `${b}/sitemap/coworking-spaces-sitemap.xml` },
    { loc: `${b}/sitemap/virtual-office-spaces-sitemap.xml` },
    { loc: `${b}/sitemap/office-space-sitemap.xml` },
    { loc: `${b}/sitemap/coliving-spaces-sitemap.xml` },
    { loc: `${b}/sitemap/building-pages-sitemap.xml` },
  ];
}

/** Group listings by canonical city slug, keeping only cities that have a city page. */
function groupByCity(vertical: SpaceVertical, items: InventorySpace[]): Map<string, InventorySpace[]> {
  const byCity = new Map<string, InventorySpace[]>();
  for (const item of items) {
    const city = citySlugOf(item);
    if (!city || !isCityPage(vertical, city)) continue;
    const list = byCity.get(city) ?? [];
    list.push(item);
    byCity.set(city, list);
  }
  return byCity;
}

/**
 * `/{vertical}/{city}` — coworking, managed office and coliving cities with at least one
 * live listing; every virtual office catalog city (those pages are content pages).
 */
export async function collectCityPagesSitemapEntries(): Promise<SitemapUrlEntry[]> {
  const [coworking, managedOffice, coliving] = await Promise.all([
    loadCoworkingInventory(),
    loadManagedOfficeInventory(),
    loadColivingInventory(),
  ]);

  const entries: SitemapUrlEntry[] = [];
  const inventoryByVertical: Array<[SpaceVertical, InventorySpace[]]> = [
    ["coworking", coworking],
    ["office-space", managedOffice],
    ["coliving", coliving],
  ];
  for (const [vertical, items] of inventoryByVertical) {
    for (const [city, list] of groupByCity(vertical, items)) {
      entries.push({ loc: cityUrl(vertical, city), lastmod: latest(list) });
    }
  }

  for (const entry of AVAILABLE_CITY_VIRTUAL_OFFICE) {
    const city = canonicalCoworkingCitySlug(slugifyPgName(String(entry.name)));
    if (city && isCityPage("virtual-office", city)) {
      entries.push({ loc: cityUrl("virtual-office", city) });
    }
  }

  return sortByLoc(entries);
}

type LocalityCandidate = Pick<LocalityPage, "vertical" | "city" | "locality">;

/**
 * Does the locality page itself find listings? The sitemap groups listings by their own area name,
 * but the page resolves the area through the catalog (e.g. "JP Nagar" vs "J P Nagar") and can come
 * up empty — then it is `noindex`. Asking the page's own loaders keeps the two from disagreeing.
 */
async function localityPageHasListings(c: LocalityCandidate): Promise<boolean> {
  try {
    // The listing index answers most checks without loading the page's listings from the API.
    if (c.vertical === "coliving") {
      const page = await getColivingLocationPageContent(c.city, c.locality);
      if (!page) return false;
      if (await colivingLocalityInIndex(page)) return true;
      return (await loadColivingLocalityPgs(page)).totalRecords > 0;
    }
    if (c.vertical === "coworking") {
      if (await coworkingLocalityInIndex(c.city, c.locality)) return true;
      const page = await getVerticalLocationPageContent("coworking", c.city, c.locality);
      return Boolean(page && page.totalSpaces > 0);
    }
    return true;
  } catch {
    // An API hiccup should not drop real pages from the sitemap.
    return true;
  }
}

/** Run `check` over items, a few at a time, keeping those that pass. */
async function filterWithLimit<T>(items: T[], limit: number, check: (item: T) => Promise<boolean>): Promise<T[]> {
  const keep: boolean[] = new Array(items.length).fill(false);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      keep[i] = await check(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return items.filter((_, i) => keep[i]);
}

/** One area page that exists and shows listings (what the locality sitemap lists). */
export type LocalityPage = {
  vertical: SpaceVertical;
  city: string;
  /** URL segment, e.g. "sector-44". */
  locality: string;
  /** Area name as most listings spell it, e.g. "Sector 44". */
  name: string;
  /** Live listings in the area. */
  count: number;
  /** Slugs of those listings. */
  slugs: string[];
  entry: SitemapUrlEntry;
  /** No listings tagged with the area: the page shows the {@link count} listings nearest to it. */
  nearby?: boolean;
};

/** The spelling most listings in a group use. */
function commonName(names: Array<string | undefined>): string {
  const counts = new Map<string, number>();
  for (const n of names) if (n) counts.set(n, (counts.get(n) ?? 0) + 1);
  let best = "";
  let bestCount = 0;
  for (const [n, c] of counts) if (c > bestCount) [best, bestCount] = [n, c];
  return best;
}

/**
 * `/{vertical}/{city}/{locality}` — coworking, managed office and coliving localities with at least
 * {@link MIN_LISTINGS_FOR_LOCALITY_PAGE} live listings whose page actually shows them.
 * Checked once an hour (the page checks call the API), then served from memory.
 * Shared by the locality sitemap and the "Browse by area" links on city pages.
 */
export const collectLocalityPages = cachedLoader(async (): Promise<LocalityPage[]> => {
  const [coworking, managedOffice, coliving] = await Promise.all([
    loadCoworkingInventory(),
    loadManagedOfficeInventory(),
    loadColivingInventory(),
  ]);

  const candidates: LocalityPage[] = [];
  const inventoryByVertical: Array<[SpaceVertical, InventorySpace[]]> = [
    ["coworking", coworking],
    ["office-space", managedOffice],
    ["coliving", coliving],
  ];
  for (const [vertical, items] of inventoryByVertical) {
    for (const [city, list] of groupByCity(vertical, items)) {
      const byLocality = new Map<string, InventorySpace[]>();
      for (const item of list) {
        const locality = item.localityName ? slugifyMicroLocationName(item.localityName) : "";
        if (!locality) continue;
        const group = byLocality.get(locality) ?? [];
        group.push(item);
        byLocality.set(locality, group);
      }
      for (const [locality, group] of byLocality) {
        if (group.length < MIN_LISTINGS_FOR_LOCALITY_PAGE) continue;
        candidates.push({
          vertical,
          city,
          locality,
          name: commonName(group.map((item) => item.localityName)),
          count: group.length,
          slugs: group.map((item) => item.slug),
          entry: {
            loc: toAbsoluteUrl(
              `/${verticalPath(vertical)}/${encodeURIComponent(city)}/${encodeURIComponent(locality)}`,
            ),
            lastmod: latest(group),
          },
        });
      }
    }
  }

  const withListings = await filterWithLimit(candidates, 6, localityPageHasListings);
  const nearby = await catalogAreasWithNearbyListings(
    inventoryByVertical,
    new Set(candidates.map((c) => `${c.vertical}/${c.city}/${c.locality}`)),
  );
  return [...withListings, ...nearby];
}, undefined, "locality-pages");

/**
 * Catalog areas with no listings tagged with them (roads and landmarks like "Sohna Road") whose page shows
 * the nearest listings instead, where enough are near for the page to be indexable (same rule as the page).
 * Counted from the listing index, so no API calls per area.
 */
async function catalogAreasWithNearbyListings(
  inventoryByVertical: Array<[SpaceVertical, InventorySpace[]]>,
  known: Set<string>,
): Promise<LocalityPage[]> {
  const out: LocalityPage[] = [];
  for (const [vertical, items] of inventoryByVertical) {
    if (vertical !== "coworking" && vertical !== "coliving") continue;
    for (const [city, list] of groupByCity(vertical, items)) {
      const cityId = getCatalogCityIdBySlug(city);
      if (!cityId) continue;
      // Areas that already have listings tagged with them are handled by their own page.
      const tagged = new Set(list.map((i) => (i.localityName ? slugifyMicroLocationName(i.localityName) : "")));
      let areas;
      try {
        areas = await loadMicroLocationsByCitySpaceType(cityId, vertical);
      } catch {
        continue;
      }
      const seen = new Set<string>();
      for (const area of areas) {
        const locality = slugifyMicroLocationName(area.name);
        if (!locality || seen.has(locality) || tagged.has(locality) || known.has(`${vertical}/${city}/${locality}`)) continue;
        seen.add(locality);
        try {
          if (vertical === "coworking" && (await coworkingLocalityInIndex(city, locality))) continue;
          if (vertical === "coliving") {
            const page = await getColivingLocationPageContent(city, locality);
            if (!page || (await colivingLocalityInIndex(page))) continue;
          }
          const point = await localityPoint(vertical, cityId, locality);
          if (!point) continue;
          const cityName = list.find((i) => i.cityName)?.cityName;
          const count = await countNearbyInIndex(vertical, cityId, point, cityName);
          if (count < NEARBY_MIN_FOR_INDEX[vertical]) continue;
          out.push({
            vertical,
            city,
            locality,
            name: area.name.trim(),
            count,
            slugs: [],
            nearby: true,
            entry: {
              loc: toAbsoluteUrl(`/${verticalPath(vertical)}/${encodeURIComponent(city)}/${encodeURIComponent(locality)}`),
            },
          });
        } catch {
          // One area failing to resolve must not drop the rest.
        }
      }
    }
  }
  return out;
}

export async function collectLocalityPagesSitemapEntries(): Promise<SitemapUrlEntry[]> {
  return sortByLoc((await collectLocalityPages()).map((c) => c.entry));
}

/** `/{vertical}/{slug}` for each live listing; slugs that collide with a city page are skipped. */
function detailEntries(vertical: SpaceVertical, items: InventorySpace[]): SitemapUrlEntry[] {
  return sortByLoc(
    items
      .filter((item) => !isCityPage(vertical, item.slug))
      .map((item) => ({
        loc: toAbsoluteUrl(`/${verticalPath(vertical)}/${encodeURIComponent(item.slug)}`),
        lastmod: item.updatedAt,
      })),
  );
}

export async function collectCoworkingSpacesSitemapEntries(): Promise<SitemapUrlEntry[]> {
  return detailEntries("coworking", await loadCoworkingInventory());
}

export async function collectVirtualOfficeSpacesSitemapEntries(): Promise<SitemapUrlEntry[]> {
  return detailEntries("virtual-office", await loadVirtualOfficeInventory());
}

export async function collectOfficeSpaceSitemapEntries(): Promise<SitemapUrlEntry[]> {
  return detailEntries("office-space", await loadManagedOfficeInventory());
}

export async function collectColivingSpacesSitemapEntries(): Promise<SitemapUrlEntry[]> {
  // Only PG pages Google should index; noindex ones are still linked from their city and area pages.
  return detailEntries("coliving", (await loadColivingInventory()).filter(isIndexablePg));
}

/**
 * A PG page Google should index: not switched off in admin, and in a city that has a city page.
 * PGs elsewhere (Faridabad, Dehradun…) have nothing linking to them but each other, so they are
 * `noindex` until their city has enough PGs for a city page.
 */
export function isIndexablePg(item: Pick<InventorySpace, "indexable" | "cityId" | "cityName">): boolean {
  if (item.indexable === false) return false;
  const city = citySlugOf(item as InventorySpace);
  return city != null && isCityPage("coliving", city);
}

/** `/building/{slug}` for every office building with 2+ live coworking centres or managed offices. */
export async function collectBuildingPagesSitemapEntries(): Promise<SitemapUrlEntry[]> {
  return sortByLoc(
    (await loadBuildings()).map((building) => ({
      loc: toAbsoluteUrl(`/building/${encodeURIComponent(building.slug)}`),
      lastmod: building.updatedAt,
    })),
  );
}
