"use client";

import { CoworkingFilteredListing } from "@/modules/coworking/components/coworking-filtered-listing";
import { CoworkingLeadForm } from "@/modules/coworking/components/coworking-lead-form";
import { Pagination } from "@/modules/city-pages/components/pagination";
import type { LocationPageData } from "@/types";
import { displayCityName } from "@/utils/format";

type LocationListingExperienceProps = {
  data: LocationPageData;
};

export function LocationListingExperience({ data }: LocationListingExperienceProps) {
  if (data.vertical === "coworking" && data.catalogCityId) {
    const listBasePath = `/coworking/${data.citySlug}/${data.locationSlug}`;

    return (
      <CoworkingFilteredListing
        listBasePath={listBasePath}
        catalogCityId={data.catalogCityId}
        locationLabel={data.locationName}
        microLocationId={data.workspaceMicroLocationId}
        seedSpaces={data.spaces}
        initialListing={data.initialCoworkingListing}
        showPopularLocalities={false}
        inlineLead={
          <CoworkingLeadForm
            citySlug={data.citySlug}
            cityName={displayCityName(data.city.name)}
            areaName={data.locationName}
            placement="coworking_inline"
            layout="wide"
            title="Not sure which one fits?"
            subtitle={`Tell us your seats — we'll WhatsApp you a shortlist of 3–5 ${data.locationName} spaces with prices.`}
            className="mx-auto max-w-3xl"
          />
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <Pagination
        spaces={data.spaces}
        coworkingWorkspaces={null}
        ctaLabel={data.vertical === "coworking" ? "View Details" : "Get Quote"}
        cardVariant="airbnb"
      />
    </div>
  );
}
