import { cache } from "react";

import { buildPgColivingCityPageParams, buildPgColivingLocationPageParams } from "@/lib/pg-list-priority";
import { getCatalogCityIdBySlug } from "@/services/catalog-city-id";
import {
  loadMicroLocationsByCitySpaceType,
  normalizeLocationSegment,
  resolveMicroLocationFromSegment,
  slugifyMicroLocationName,
} from "@/services/location-api";
import {
  EMPTY_CITY_PAGE_FILTERS,
  buildLocationPageDataFromSpaces,
  getCityPageData,
  getLocationPageData,
} from "@/services/mock-db";
import { countNearbyInIndex, loadNearbyPgs, localityPoint } from "@/services/nearby-listings";
import { fetchPgList } from "@/services/pg-api";
import type { LocationPageData } from "@/types";
import type { PgDetail } from "@/types/pg.model";
import { toTitleCase } from "@/utils/format";

function localityNameFromCityFallback(
  cityPage: NonNullable<ReturnType<typeof getCityPageData>>,
  locationSegment: string,
): string {
  const norm = normalizeLocationSegment(locationSegment).toLowerCase().replace(/_/g, "-");
  const fromPopular = cityPage.popularLocations.find((loc) => {
    const slug = loc.slug.trim().toLowerCase().replace(/_/g, "-");
    return slug === norm || slugifyMicroLocationName(loc.name) === norm;
  });
  if (fromPopular?.name) return fromPopular.name;
  return toTitleCase(norm.replace(/-/g, " "));
}

async function resolveColivingLocalityName(
  citySlug: string,
  locationSegment: string,
): Promise<{ localityName: string; locationSlug: string } | null> {
  const cityPage = getCityPageData("coliving", citySlug, EMPTY_CITY_PAGE_FILTERS);
  if (!cityPage) return null;

  const locationSlug = normalizeLocationSegment(locationSegment).toLowerCase().replace(/_/g, "-");

  if (cityPage.catalogCityId) {
    const hits = await loadMicroLocationsByCitySpaceType(cityPage.catalogCityId, "coliving");
    const hit = resolveMicroLocationFromSegment(hits, locationSegment);
    if (hit?.name?.trim()) {
      return { localityName: hit.name.trim(), locationSlug };
    }
    const { findInventoryLocality } = await import("@/services/inventory-locality");
    const fromInventory = await findInventoryLocality("coliving", citySlug, locationSegment);
    if (fromInventory) return { localityName: fromInventory.name, locationSlug };
  }

  return {
    localityName: localityNameFromCityFallback(cityPage, locationSegment),
    locationSlug,
  };
}

function applyColivingLocalityToPage(
  page: LocationPageData,
  localityName: string,
  locationSlug: string,
): LocationPageData {
  const cityName = page.city.name;
  return {
    ...page,
    locationSlug,
    locationName: localityName,
    title: `PG & Coliving in ${localityName}, ${cityName}`,
    subtitle: `Explore furnished coliving rooms and PG options with meals, WiFi, and security near ${localityName}, ${cityName}.`,
  };
}

async function fetchColivingLocationPageContent(
  citySlug: string,
  locationSegment: string,
): Promise<LocationPageData | null> {
  const resolved = await resolveColivingLocalityName(citySlug, locationSegment);
  if (!resolved) return null;

  const { localityName, locationSlug } = resolved;
  const seedSlug = locationSlug || normalizeLocationSegment(locationSegment);

  const seedPage = getLocationPageData("coliving", citySlug, seedSlug, EMPTY_CITY_PAGE_FILTERS);
  if (seedPage) {
    return applyColivingLocalityToPage(seedPage, localityName, locationSlug);
  }

  const cityPage = getCityPageData("coliving", citySlug, EMPTY_CITY_PAGE_FILTERS);
  if (!cityPage) return null;

  const built = buildLocationPageDataFromSpaces(
    "coliving",
    cityPage.city,
    citySlug,
    locationSlug,
    [],
    EMPTY_CITY_PAGE_FILTERS,
    cityPage.catalogCityId,
  );

  if (!built) return null;
  return applyColivingLocalityToPage(built, localityName, locationSlug);
}

export const getColivingLocationPageContent: typeof fetchColivingLocationPageContent =
  typeof window === "undefined"
    ? cache(fetchColivingLocationPageContent)
    : fetchColivingLocationPageContent;

/** True when the URL segment is a catalog micro-location or a popular locality of the city. */
async function isKnownColivingLocality(citySlug: string, locationSegment: string): Promise<boolean> {
  const cityPage = getCityPageData("coliving", citySlug, EMPTY_CITY_PAGE_FILTERS);
  if (!cityPage) return false;
  const norm = normalizeLocationSegment(locationSegment).toLowerCase().replace(/_/g, "-");
  if (cityPage.popularLocations.some((loc) => loc.slug.toLowerCase() === norm)) return true;
  if (!cityPage.catalogCityId) return false;
  const hits = await loadMicroLocationsByCitySpaceType(cityPage.catalogCityId, "coliving");
  return resolveMicroLocationFromSegment(hits, locationSegment) != null;
}

const fetchLocalityPgs = cache((catalogCityId: string | undefined, cityName: string, localityName: string) =>
  fetchPgList(buildPgColivingLocationPageParams(catalogCityId, cityName, localityName)),
);

/** PGs for a locality page. Throws when the API fails, so an outage never looks like an empty locality. */
export function loadColivingLocalityPgs(page: LocationPageData) {
  const catalogCityId = page.catalogCityId ?? getCatalogCityIdBySlug(page.citySlug) ?? undefined;
  return fetchLocalityPgs(catalogCityId, page.city.name, page.locationName);
}

/** PGs shown per page on a locality page (`?page=N`). */
export const COLIVING_LOCALITY_PAGE_SIZE = 48;

const fetchLocalityPgsPage = cache(
  (catalogCityId: string | undefined, cityName: string, localityName: string, pageNum: number) =>
    fetchPgList(
      buildPgColivingLocationPageParams(catalogCityId, cityName, localityName, {
        limit: COLIVING_LOCALITY_PAGE_SIZE,
        page: pageNum,
      }),
    ),
);

/** One page of a locality page's PG list. Throws when the API fails. */
export function loadColivingLocalityPgsPage(page: LocationPageData, pageNum: number) {
  const catalogCityId = page.catalogCityId ?? getCatalogCityIdBySlug(page.citySlug) ?? undefined;
  return fetchLocalityPgsPage(catalogCityId, page.city.name, page.locationName, pageNum);
}

/** A locality page exists when the catalog knows the locality or a PG is listed in it. */
export async function colivingLocalityExists(citySlug: string, locationSegment: string): Promise<boolean> {
  const page = await getColivingLocationPageContent(citySlug, locationSegment);
  if (!page) return false;
  const pgs = await loadColivingLocalityPgs(page);
  return pgs.totalRecords > 0 || isKnownColivingLocality(citySlug, locationSegment);
}

/** Locality label for `GET /api/user/pgs?locality=` on coliving microlocation routes. */
export async function resolveColivingLocalityForPgList(
  citySlug: string,
  locationSegment: string,
): Promise<string | null> {
  const resolved = await resolveColivingLocalityName(citySlug, locationSegment);
  return resolved?.localityName ?? null;
}

export type ColivingNearby = {
  items: PgDetail[];
  distanceBySlug: Record<string, number>;
  onAreaSlugs: string[];
  total: number;
  mode: "near" | "city";
};

/**
 * For an area page with no PGs tagged with the area: the PGs nearest to it (by map point), or, when none
 * are within reach, a few popular PGs in the city so the visitor still has options.
 */
export async function loadColivingNearby(page: LocationPageData, locationSegment: string): Promise<ColivingNearby> {
  const catalogCityId = page.catalogCityId ?? getCatalogCityIdBySlug(page.citySlug) ?? undefined;
  const point = await localityPoint("coliving", catalogCityId, locationSegment);
  if (point) {
    const near = await loadNearbyPgs(page.city.name, point, page.locationName);
    if (near.items.length) return { ...near, mode: "near" };
  }
  const city = await fetchPgList(buildPgColivingCityPageParams(catalogCityId, page.city.name, { limit: 12, page: 1 }));
  return { items: city.data, distanceBySlug: {}, onAreaSlugs: [], total: 0, mode: "city" };
}

/** PGs within reach of the area, from the listing index (for robots / sitemap decisions). */
export async function colivingNearbyCount(page: LocationPageData, locationSegment: string): Promise<number> {
  const catalogCityId = page.catalogCityId ?? getCatalogCityIdBySlug(page.citySlug) ?? undefined;
  if (!catalogCityId) return 0;
  const point = await localityPoint("coliving", catalogCityId, locationSegment);
  return point ? countNearbyInIndex("coliving", catalogCityId, point, page.city.name) : 0;
}
