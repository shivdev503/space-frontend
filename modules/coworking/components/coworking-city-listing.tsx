"use client";

import type { ReactNode } from "react";

import { CoworkingFilteredListing } from "@/modules/coworking/components/coworking-filtered-listing";
import type { CityPageData } from "@/types";
import { displayCityName } from "@/utils/format";

export function CoworkingCityListing({
  data,
  showPopularLocalities = true,
  inlineLead,
}: {
  data: CityPageData;
  showPopularLocalities?: boolean;
  inlineLead?: ReactNode;
}) {
  const localityFallback = data.popularLocations.map((loc) => ({
    name: loc.name,
    slug: loc.slug,
  }));

  return (
    <CoworkingFilteredListing
      listBasePath={`/coworking/${data.city.slug}`}
      catalogCityId={data.catalogCityId ?? ""}
      locationLabel={displayCityName(data.city.name)}
      seedSpaces={data.spaces}
      initialListing={data.initialCoworkingListing}
      showPopularLocalities={showPopularLocalities}
      inlineLead={inlineLead}
      popularLocalities={
        data.catalogCityId
          ? {
              catalogCityId: data.catalogCityId,
              citySlug: data.city.slug,
              fallbackLocations: localityFallback,
            }
          : undefined
      }
    />
  );
}
