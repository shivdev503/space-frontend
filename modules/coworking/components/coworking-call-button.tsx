"use client";

import { Phone } from "lucide-react";

import { pushDataLayer } from "@/lib/gtm";

/** Number the floating call button dials on coworking city and area pages (the site-wide number stays in contact-data). */
const COWORKING_CALL_HREF = "tel:+919999300502";

/** Round "call now" button floating at the bottom right on mobile (coworking city and area pages). */
export function CoworkingCallButton({ citySlug, areaSlug }: { citySlug: string; areaSlug?: string }) {
  return (
    <a
      href={COWORKING_CALL_HREF}
      onClick={() =>
        pushDataLayer({ event: "call_click", placement: "coworking_mobile_float", city: citySlug, area: areaSlug ?? "" })
      }
      aria-label="Call SpaceWallah now"
      title="Call now"
      className="fixed bottom-5 right-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-[#12B886] text-white shadow-[0_8px_24px_rgba(18,184,134,0.45)] transition active:scale-95 lg:hidden"
    >
      <span className="vo-call-ring absolute inset-0 rounded-full bg-[#12B886]" aria-hidden />
      <Phone className="vo-call-icon relative h-6 w-6 fill-white" aria-hidden />
    </a>
  );
}
