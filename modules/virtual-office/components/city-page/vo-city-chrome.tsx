"use client";

import { Phone } from "lucide-react";

import { pushDataLayer } from "@/lib/gtm";
import { formatInrPrice, getCityLowestMonthlyPrice, type VirtualOfficeCatalogCity } from "@/lib/virtual-office-city-catalog";
import { VoDarkButton } from "@/modules/virtual-office/components/city-page/vo-city-design";
import { useVoCityLead } from "@/modules/virtual-office/components/city-page/vo-city-lead-context";

/** Number the floating call button dials (virtual office city pages only; the site-wide number stays in contact-data). */
const VO_CALL_HREF = "tel:+918796483232";

export function VoCityMobileBar({ catalog, citySlug }: { catalog: VirtualOfficeCatalogCity; citySlug: string }) {
  const { openLead } = useVoCityLead();
  const from = getCityLowestMonthlyPrice(catalog);

  return (
    <>
      {/* Round "call now" button floating at the bottom right, just above the bar's Get Prices button. */}
      <a
        href={VO_CALL_HREF}
        onClick={() => pushDataLayer({ event: "call_click", placement: "vo_city_mobile_float", city: citySlug })}
        aria-label="Call SpaceWallah now"
        title="Call now"
        className="fixed bottom-[78px] right-4 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#12B886] text-white shadow-[0_8px_24px_rgba(18,184,134,0.45)] transition active:scale-95 lg:hidden"
      >
        <span className="vo-call-ring absolute inset-0 rounded-full bg-[#12B886]" aria-hidden />
        <Phone className="vo-call-icon relative h-6 w-6 fill-white" aria-hidden />
      </a>

      <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-2.5 border-t border-[#E2EBE7] bg-white px-4 py-2.5 shadow-[0_-8px_30px_rgba(11,59,46,0.08)] lg:hidden">
        <div className="min-w-0 flex-1 text-xs leading-snug text-muted">
          From <b className="text-base font-extrabold text-ink">{formatInrPrice(from)}/mo</b>
        </div>
        <VoDarkButton onClick={openLead} className="shrink-0 px-5 py-2.5 text-sm">
          Get Prices
        </VoDarkButton>
      </div>
    </>
  );
}
