"use client";

import { Phone } from "lucide-react";

import { CONTACT_PHONE_HREF } from "@/lib/contact-data";
import { pushDataLayer } from "@/lib/gtm";
import { formatInrPrice, getCityLowestMonthlyPrice, type VirtualOfficeCatalogCity } from "@/lib/virtual-office-city-catalog";
import { VoOutlineButton } from "@/modules/virtual-office/components/city-page/vo-city-design";
import { useVoCityLead } from "@/modules/virtual-office/components/city-page/vo-city-lead-context";

/**
 * Mobile bottom bar: price, a one-tap "Call Now" and "Get Prices". It is the only fixed element on the
 * page (no extra floating button), so it covers no more content than before; the page keeps pb-20 for it.
 */
export function VoCityMobileBar({ catalog, citySlug }: { catalog: VirtualOfficeCatalogCity; citySlug: string }) {
  const { openLead } = useVoCityLead();
  const from = getCityLowestMonthlyPrice(catalog);

  return (
    <div
      data-bottom-bar
      className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-2 border-t border-[#E2EBE7] bg-white px-3 py-2.5 pb-[max(10px,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(11,59,46,0.08)] min-[380px]:gap-2.5 min-[380px]:px-4 lg:hidden"
    >
      <div className="min-w-0 shrink text-[11px] leading-tight text-muted max-[339px]:hidden">
        From
        <b className="block whitespace-nowrap text-[15px] font-extrabold text-ink">{formatInrPrice(from)}/mo</b>
      </div>
      <a
        href={CONTACT_PHONE_HREF}
        onClick={() => pushDataLayer({ event: "call_click", placement: "vo_city_mobile_bar", city: citySlug })}
        aria-label="Call SpaceWallah now"
        className="vo-call-now relative inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[#12B886] px-4 text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(18,184,134,0.35)] transition active:scale-[0.98]"
      >
        <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/20">
          <span className="vo-call-ring absolute inset-0 rounded-full bg-white/40" aria-hidden />
          <Phone className="vo-call-icon relative h-4 w-4 fill-white" aria-hidden />
        </span>
        Call Now
      </a>
      <VoOutlineButton onClick={openLead} className="min-h-[46px] shrink-0 px-4 py-2 text-sm">
        Get Prices
      </VoOutlineButton>
    </div>
  );
}
