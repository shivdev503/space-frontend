"use client";

import { MessageCircle, Phone } from "lucide-react";

import { COWORKING_CALL_HREF, coworkingWhatsAppHref } from "@/lib/coworking-contact";
import { pushDataLayer } from "@/lib/gtm";

/**
 * Bottom bar on mobile for coworking city and area pages: Call, WhatsApp and Get prices
 * (Get prices scrolls to the first lead form on the page).
 */
export function CoworkingCallButton({
  citySlug,
  cityName,
  areaSlug,
  areaName,
}: {
  citySlug: string;
  cityName?: string;
  areaSlug?: string;
  areaName?: string;
}) {
  const track = (event: string) =>
    pushDataLayer({ event, placement: "coworking_mobile_bar", city: citySlug, area: areaSlug ?? "" });

  function scrollToForm() {
    track("get_prices_click");
    const form = document.querySelector<HTMLElement>("[data-lead-form]");
    if (!form) return;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => form.querySelector<HTMLInputElement>("input[name=name]")?.focus({ preventScroll: true }), 500);
  }

  return (
    <div
      data-bottom-bar
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[auto_auto_1fr] gap-2 border-t border-[#E2EBE7] bg-white/95 px-3 pb-[calc(0.625rem+env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-8px_30px_rgba(11,59,46,0.08)] backdrop-blur lg:hidden"
    >
      <a
        href={COWORKING_CALL_HREF}
        onClick={() => track("call_click")}
        aria-label="Call SpaceWallah"
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-ink"
      >
        <Phone className="h-4 w-4 text-[color:var(--color-brand)]" aria-hidden />
        Call
      </a>
      <a
        href={coworkingWhatsAppHref(cityName, areaName)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track("whatsapp_click")}
        aria-label="WhatsApp SpaceWallah"
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 text-sm font-semibold text-white"
      >
        <MessageCircle className="h-4 w-4" aria-hidden />
        WhatsApp
      </a>
      <button
        type="button"
        onClick={scrollToForm}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-[color:var(--color-brand)] px-3 text-sm font-semibold text-white"
      >
        Get prices
      </button>
    </div>
  );
}
