/**
 * Nearest listings for an area page that has none tagged with the area itself.
 *
 * Many catalog areas are roads, corridors or landmarks ("Sohna Road", "Golf Course Road", "Cyber City")
 * while listings are saved by sector or neighbourhood ("Sector 49", "DLF Phase 2"), so those pages came up
 * empty. Every catalog area and most listings have a map point, so such a page shows the real listings
 * closest to it instead, each with its distance. Server only.
 *
 * Google: a page is indexable only when enough listings are near (see {@link NEARBY_MIN_FOR_INDEX});
 * otherwise it stays `noindex` and just helps the visitor.
 */

import axios, { type AxiosInstance } from "axios";

import { cachingAdapter } from "@/lib/api-response-cache";
import { pgApiCityName } from "@/lib/pg-list-priority";
import { resolvePgListingSlug } from "@/lib/pg-slug";
import { buildApiClientHeaders } from "@/services/api-client-headers";
import {
  coworkingCardRow,
  coworkingWorkspacesListForCity,
  normalizeCoworkingWorkspacePricing,
} from "@/services/coworking-api";
import {
  isCoworkingUserApiProxyEnabled,
  resolveCoworkingApiBaseUrl,
  resolveCoworkingApiTimeoutMs,
} from "@/services/env-config";
import {
  loadMicroLocationsByCitySpaceType,
  resolveMicroLocationFromSegment,
  type MicroLocationSpaceType,
} from "@/services/location-api";
import { normalizePgListItems } from "@/services/pg-mapper";
import { loadListingIndex, type RawRecord } from "@/services/sitemap-inventory";
import type { CoworkingModel } from "@/types/coworking-workspace.model";
import type { PgDetail } from "@/types/pg.model";

/** How far "near" reaches. */
export const NEARBY_KM = 4;
/** Nearest listings shown on the page. */
export const NEARBY_SHOWN = 24;
/** Listings within {@link NEARBY_KM} a page needs before Google may index it. */
export const NEARBY_MIN_FOR_INDEX: Record<MicroLocationSpaceType, number> = { coliving: 6, coworking: 3 };

export type GeoPoint = { lat: number; lng: number };

export type NearbyResult<T> = {
  items: T[];
  /** Distance (km, one decimal) by listing slug. */
  distanceBySlug: Record<string, number>;
  /** Slugs whose address names the area itself (e.g. "…, Sohna Road"): shown as "On Sohna Road". */
  onAreaSlugs: string[];
  /** All listings within {@link NEARBY_KM} (more than are shown). */
  total: number;
};

export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The catalog map point of an area page (its own section's list first, then the other's). */
export async function localityPoint(
  spaceType: MicroLocationSpaceType,
  catalogCityId: string | undefined,
  segment: string,
): Promise<GeoPoint | null> {
  const cityId = catalogCityId?.trim();
  if (!cityId) return null;
  const order: MicroLocationSpaceType[] = spaceType === "coliving" ? ["coliving", "coworking"] : ["coworking", "coliving"];
  for (const type of order) {
    const hit = resolveMicroLocationFromSegment(await loadMicroLocationsByCitySpaceType(cityId, type), segment);
    if (hit && hit.lat != null && hit.lng != null) return { lat: hit.lat, lng: hit.lng };
  }
  return null;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN);

function refId(v: unknown): string {
  if (v && typeof v === "object") {
    const o = v as RawRecord;
    return str(o._id) || str(o.id);
  }
  return str(v);
}

/**
 * How many live listings are within {@link NEARBY_KM}, counted from the hourly listing index (no extra
 * API call). 0 while the backend's index has no map points yet.
 */
export async function countNearbyInIndex(
  spaceType: MicroLocationSpaceType,
  catalogCityId: string,
  point: GeoPoint,
  cityName?: string,
): Promise<number> {
  const index = await loadListingIndex();
  let n = 0;
  if (spaceType === "coworking") {
    for (const row of index.coworking) {
      const loc = row.location && typeof row.location === "object" ? (row.location as RawRecord) : {};
      if (refId(loc.city) !== catalogCityId) continue;
      const lat = num(loc.latitude);
      const lng = num(loc.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng) && distanceKm(point, { lat, lng }) <= NEARBY_KM) n += 1;
    }
    return n;
  }
  const cityLabel = cityName ? pgApiCityName(cityName).toLowerCase() : "";
  for (const row of index.pgs) {
    const sameCity = str(row.city_id) === catalogCityId || (!!cityLabel && str(row.city).toLowerCase().includes(cityLabel));
    if (!sameCity) continue;
    const lat = num(row.lat);
    const lng = num(row.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && distanceKm(point, { lat, lng }) <= NEARBY_KM) n += 1;
  }
  return n;
}

let client: AxiosInstance | null = null;

function getClient(): AxiosInstance {
  if (!client) {
    client = axios.create({
      adapter: cachingAdapter,
      baseURL: resolveCoworkingApiBaseUrl(),
      timeout: resolveCoworkingApiTimeoutMs(),
      headers: buildApiClientHeaders(),
    });
  }
  return client;
}

type NearPayload = { data?: unknown[]; totalRecords?: number; near?: unknown };

/**
 * `GET /api/user/near-listings`. An older backend without the endpoint (404) or one that ignores the
 * point (no `near` echo) counts as "nothing nearby", so a deploy order can never show wrong listings.
 */
async function fetchNear(params: Record<string, string | number>): Promise<{ rows: RawRecord[]; total: number }> {
  if (!isCoworkingUserApiProxyEnabled()) return { rows: [], total: 0 };
  try {
    const { data } = await getClient().get<NearPayload>("/api/user/near-listings", { params });
    if (!data || typeof data !== "object" || !data.near) return { rows: [], total: 0 };
    const rows = (Array.isArray(data.data) ? data.data : []).filter(
      (r): r is RawRecord => typeof r === "object" && r !== null,
    );
    return { rows, total: typeof data.totalRecords === "number" ? data.totalRecords : rows.length };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return { rows: [], total: 0 };
    throw error;
  }
}

/** "MG Road Gurugram" → "MG Road": the area name as an address would spell it. */
function areaNameForAddress(areaName: string, cityName: string): string {
  const drop = new Set([cityName, pgApiCityName(cityName), "gurgaon", "gurugram", "bangalore", "bengaluru"].map((w) => w.toLowerCase()));
  return areaName
    .split(/\s+/)
    .filter((w) => w && !drop.has(w.toLowerCase()))
    .join(" ")
    .trim();
}

/** The PGs on or nearest to the area in the city, those on it first, then nearest first. */
export async function loadNearbyPgs(cityName: string, point: GeoPoint, areaName = ""): Promise<NearbyResult<PgDetail>> {
  const { rows, total } = await fetchNear({
    type: "pg",
    name: areaNameForAddress(areaName, cityName),
    city: pgApiCityName(cityName),
    lat: point.lat,
    lng: point.lng,
    km: NEARBY_KM,
    limit: NEARBY_SHOWN,
  });
  const items: PgDetail[] = [];
  const distanceBySlug: Record<string, number> = {};
  const onAreaSlugs: string[] = [];
  for (const row of rows) {
    const pg = normalizePgListItems([row])[0];
    if (!pg) continue;
    items.push(pg);
    const slug = resolvePgListingSlug(pg);
    const d = num(row.distance_km);
    if (slug && Number.isFinite(d)) distanceBySlug[slug] = d;
    if (slug && row.on_area === true) onAreaSlugs.push(slug);
  }
  return { items, distanceBySlug, onAreaSlugs, total };
}

/** The coworking spaces nearest to `point` in the city, nearest first, as card rows. */
export async function loadNearbyWorkspaces(
  catalogCityId: string,
  point: GeoPoint,
  areaName = "",
  cityName = "",
): Promise<NearbyResult<CoworkingModel.WorkSpace>> {
  const { rows, total } = await fetchNear({
    type: "coworking",
    name: areaNameForAddress(areaName, cityName),
    city: catalogCityId,
    lat: point.lat,
    lng: point.lng,
    km: NEARBY_KM,
    limit: NEARBY_SHOWN,
  });
  const items: CoworkingModel.WorkSpace[] = [];
  const distanceBySlug: Record<string, number> = {};
  const onAreaSlugs: string[] = [];
  for (const row of rows) {
    const slug = str(row.slug);
    if (!slug) continue;
    items.push(coworkingCardRow(normalizeCoworkingWorkspacePricing(row as unknown as CoworkingModel.WorkSpace)));
    const d = num(row.distance_km);
    if (Number.isFinite(d)) distanceBySlug[slug] = d;
    if (row.on_area === true) onAreaSlugs.push(slug);
  }
  return { items, distanceBySlug, onAreaSlugs, total };
}

export type CoworkingNearby = NearbyResult<CoworkingModel.WorkSpace> & { mode: "near" | "city" };

/** Coworking area page with no spaces of its own: the nearest spaces, or popular ones in the city. */
export async function loadCoworkingNearby(
  catalogCityId: string,
  segment: string,
  areaName = "",
  cityName = "",
): Promise<CoworkingNearby> {
  const point = await localityPoint("coworking", catalogCityId, segment);
  if (point) {
    const near = await loadNearbyWorkspaces(catalogCityId, point, areaName, cityName);
    if (near.items.length) return { ...near, mode: "near" };
  }
  const city = (await coworkingWorkspacesListForCity(catalogCityId, 12)) ?? [];
  return { items: city.map(coworkingCardRow), distanceBySlug: {}, onAreaSlugs: [], total: 0, mode: "city" };
}

/** Coworking spaces within reach of the area, from the listing index (for robots / sitemap decisions). */
export async function coworkingNearbyCount(catalogCityId: string, segment: string): Promise<number> {
  const point = await localityPoint("coworking", catalogCityId, segment);
  return point ? countNearbyInIndex("coworking", catalogCityId, point) : 0;
}
