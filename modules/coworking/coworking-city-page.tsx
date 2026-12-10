import { ListingItemListJsonLd } from "@/components/seo/listing-json-ld";
import { cityTrail } from "@/lib/breadcrumb-trails";
import { Container } from "@/components/ui/container";
import { CityPageFaqSection } from "@/modules/city-pages/components/city-page-faq-section";
import { CityDirectorySection } from "@/modules/city-pages/components/city-directory-section";
import { PopularLocalitiesRail } from "@/modules/city-pages/components/popular-localities-rail";
import { CoworkingCallButton } from "@/modules/coworking/components/coworking-call-button";
import { CoworkingCityListing } from "@/modules/coworking/components/coworking-city-listing";
import {
  CoworkingCityHero,
  CoworkingInlineLead,
  CoworkingLeadSection,
  coworkingObjectionFaqs,
} from "@/modules/coworking/components/coworking-lead-sections";
import { coworkingMarketStats, coworkingTopAreas } from "@/services/market-stats";
import type { CityPageData } from "@/types";
import { displayCityName, displayPlaceName } from "@/utils/format";

/** Coworking city page, built to turn visitors (including paid ad clicks) into enquiries. */
export async function CoworkingCityPage({ data }: { data: CityPageData }) {
  // "Gurgaon", not the catalog's "Gurugram", everywhere on the page.
  const cityName = displayCityName(data.city.name);
  const citySlug = data.city.slug;
  const [stats, topAreas] = await Promise.all([coworkingMarketStats(citySlug), coworkingTopAreas(citySlug)]);
  // Area chips for the lead forms: the areas with the most listings, else the city's popular localities.
  const areas = topAreas.length
    ? topAreas
    : [...data.popularLocations]
        .sort((a, b) => (b.spaceCount ?? 0) - (a.spaceCount ?? 0))
        .map((loc) => loc.name)
        .slice(0, 5);
  const count = data.initialCoworkingListing?.totalRecords || stats?.count || null;

  return (
    <>
      <ListingItemListJsonLd
        name={data.title}
        items={(data.initialCoworkingListing?.rows ?? []).map((w) => ({ name: w.name, href: `/coworking/${w.slug.trim()}` }))}
      />
      <CoworkingCityHero
        title={data.title}
        breadcrumbs={cityTrail(data.vertical, cityName)}
        citySlug={citySlug}
        cityName={cityName}
        areas={areas}
        count={count}
        minPrice={stats?.minPrice ?? null}
      >
        {data.catalogCityId ? (
          <PopularLocalitiesRail
            catalogCityId={data.catalogCityId}
            citySlug={citySlug}
            fallbackLocations={data.popularLocations.map((loc) => ({
              name: loc.name,
              slug: loc.slug,
            }))}
          />
        ) : null}
      </CoworkingCityHero>
      <section className="pb-14 pt-0 sm:pb-20">
        <Container>
          <CoworkingCityListing
            data={data}
            showPopularLocalities={false}
            inlineLead={<CoworkingInlineLead citySlug={citySlug} cityName={cityName} areas={areas} />}
          />
        </Container>
      </section>
      <CoworkingLeadSection citySlug={citySlug} cityName={cityName} areas={areas} />
      <div className="pt-14 sm:pt-20">
        <CityPageFaqSection pageTitle={data.title} faqs={[...coworkingObjectionFaqs(cityName), ...data.faqs].map((f) => ({
            ...f,
            question: displayPlaceName(f.question),
            answer: displayPlaceName(f.answer),
          }))} />
      </div>
      <CityDirectorySection vertical={data.vertical} citySlug={citySlug} cityName={cityName} />
      <div className="h-20 lg:hidden" aria-hidden />
      <CoworkingCallButton citySlug={citySlug} cityName={cityName} />
    </>
  );
}
