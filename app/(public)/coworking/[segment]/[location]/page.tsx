import type { Metadata } from "next";

import { notFound } from "next/navigation";

import { buildMetadataWithCmsSeoFallback } from "@/lib/metadata-with-cms-seo";
import { withPageMetadata } from "@/lib/pagination-metadata";
import { pathnameToSeoSlug } from "@/lib/pathname-to-seo-slug";
import { seoFaqsOrFallback } from "@/lib/seo-page-faqs";
import { seoPageTitleOrFallback } from "@/lib/seo-page-title";
import { coworkingLocalitySeo } from "@/lib/seo-templates";
import { VerticalLocationPage } from "@/modules/location-pages/vertical-location-page";
import { CoworkingCallButton } from "@/modules/coworking/components/coworking-call-button";
import { displayCityName } from "@/utils/format";
import { CoworkingLeadSection } from "@/modules/coworking/components/coworking-lead-sections";
import { getVerticalLocationPageContent, loadInitialCoworkingListing } from "@/services/coworking-api";
import { coworkingMarketStats } from "@/services/market-stats";
import { coworkingAreaInsights } from "@/services/area-insights";
import { NEARBY_MIN_FOR_INDEX, coworkingNearbyCount, loadCoworkingNearby } from "@/services/nearby-listings";
import { pageFromSearchParams } from "@/lib/pagination-metadata";
import { getSeoBySlug } from "@/services/seo-content";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ segment: string; location: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const [{ segment, location }, sp] = await Promise.all([params, searchParams]);
  const page = await getVerticalLocationPageContent("coworking", segment, location);

  if (!page) notFound();

  const stats = await coworkingMarketStats(segment, location);
  const metadata = await buildMetadataWithCmsSeoFallback(
    `/coworking/${page.citySlug}/${page.locationSlug}`,
    coworkingLocalitySeo(page.locationName, page.city.name, stats),
  );
  if (page.totalSpaces > 0) return withPageMetadata(metadata, sp);
  // No spaces tagged with the area: the page shows the nearest ones. Worth indexing only when there are enough.
  const nearby = page.catalogCityId ? await coworkingNearbyCount(page.catalogCityId, location) : 0;
  return nearby >= NEARBY_MIN_FOR_INDEX.coworking && pageFromSearchParams(sp) === 1
    ? withPageMetadata(metadata, sp)
    : { ...metadata, robots: { index: false, follow: true } };
}

export default async function CoworkingLocationPage({
  params,
  searchParams,
}: {
  params: Promise<{ segment: string; location: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ segment, location }, sp] = await Promise.all([params, searchParams]);
  const data = await getVerticalLocationPageContent("coworking", segment, location);

  if (!data) {
    notFound();
  }

  const pathname = `/coworking/${segment}/${location}`;
  const [seo, initialCoworkingListing, insights] = await Promise.all([
    getSeoBySlug(pathnameToSeoSlug(pathname)),
    loadInitialCoworkingListing(data.catalogCityId ?? "", sp, data.workspaceMicroLocationId),
    coworkingAreaInsights(data.citySlug, data.city.name, data.locationName, data.locationSlug),
  ]);
  // No spaces tagged with the area (roads, landmarks…): show the nearest ones instead.
  const nearbyCoworking =
    !initialCoworkingListing?.rows.length && data.totalSpaces === 0 && data.catalogCityId
      ? await loadCoworkingNearby(data.catalogCityId, location, data.locationName, data.city.name)
      : null;
  return (
    <>
      <VerticalLocationPage
        data={{
          ...data,
          nearbyCoworking,
          title: seoPageTitleOrFallback(seo, data.title),
          // CMS FAQs win; otherwise FAQs answered from this area's own listings (not the generic template).
          faqs: seoFaqsOrFallback(seo, insights?.faqs.length ? insights.faqs : data.faqs),
          initialCoworkingListing,
        }}
        insights={insights}
      />
      <CoworkingLeadSection citySlug={data.citySlug} cityName={displayCityName(data.city.name)} areas={[]} areaName={data.locationName} />
      <div className="h-20 lg:hidden" aria-hidden />
      <CoworkingCallButton
        citySlug={data.citySlug}
        cityName={displayCityName(data.city.name)}
        areaSlug={data.locationSlug}
        areaName={data.locationName}
      />
    </>
  );
}
