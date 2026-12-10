"use client";

import { ArrowRight, Loader2, MessageCircle } from "lucide-react";
import { FormEvent, useState } from "react";

import {
  COWORKING_PHONE_DISPLAY,
  COWORKING_REPLY_HOURS,
  COWORKING_REPLY_PROMISE,
  coworkingWhatsAppHref,
} from "@/lib/coworking-contact";
import { pushDataLayer } from "@/lib/gtm";
import { toPhone10 } from "@/lib/phone-norm";
import { buildUserEnquiryBody } from "@/lib/user-enquiry-payload";
import { submitUserEnquiry, UserEnquiryError } from "@/services/user-enquiry-api";
import { cn } from "@/utils/cn";
import { displayPlaceName } from "@/utils/format";

const SEAT_OPTIONS = ["1–5", "6–15", "16–50", "50+"] as const;
const ANY_AREA = "Any area";

export type CoworkingLeadFormProps = {
  citySlug: string;
  cityName: string;
  /** Area chips offered (e.g. the city's popular localities). An "Any area" chip is added. */
  areas?: string[];
  /** Fixed area for area pages: no area chips, the lead is tagged with it. */
  areaName?: string;
  /** Where the form sits, for analytics (hero, inline, section). */
  placement: string;
  title?: string;
  subtitle?: string;
  /** "wide" lays the fields out in two columns on large screens. */
  layout?: "stack" | "wide";
  className?: string;
};

/** Short coworking lead form (name, WhatsApp number, seats, area) with the WhatsApp line under it. */
export function CoworkingLeadForm({
  citySlug,
  cityName,
  areas = [],
  areaName,
  placement,
  title,
  subtitle,
  layout = "stack",
  className,
}: CoworkingLeadFormProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [seats, setSeats] = useState<string>("");
  const [area, setArea] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const place = areaName ? `${areaName}, ${cityName}` : cityName;
  const whatsappHref = coworkingWhatsAppHref(cityName, areaName);
  const areaChips = areaName ? [] : [...areas.slice(0, 5), ANY_AREA];
  const wide = layout === "wide";

  function onWhatsAppClick(where: string) {
    pushDataLayer({ event: "whatsapp_click", placement: `${placement}_${where}`, city: citySlug, area: areaName ?? "" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    const phone10 = toPhone10(phone);
    if (!phone10) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    const chosenArea = areaName ?? (area && area !== ANY_AREA ? area : "");
    const requirement = [
      "Coworking",
      `Seats: ${seats || "Not given"}`,
      `Area: ${chosenArea || "Any"}`,
    ].join(" · ");

    setPending(true);
    try {
      const body = buildUserEnquiryBody({
        name: name.trim(),
        // The API needs an email; the form only asks for name and phone.
        email: `cw-lead-${phone10}@clients.spacewallah.com`,
        phone: phone10,
        interestedIn: requirement,
        city: citySlug,
        microlocation: chosenArea || undefined,
        pageUrl: typeof window !== "undefined" ? window.location.href : "https://www.spacewallah.com",
        mxSpaceType: "Web Coworking",
        noOfPerson: seats || undefined,
      });
      await submitUserEnquiry(body);
      setDone(true);
    } catch (e) {
      if (e instanceof UserEnquiryError && e.needLogin) {
        setError("Could not send right now. Please WhatsApp us instead.");
      } else {
        setError(e instanceof Error ? e.message : "Could not send right now. Please try again.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      data-lead-form
      className={cn(
        "relative scroll-mt-24 overflow-hidden rounded-[1.25rem] border border-[#E2EBE7] bg-white shadow-[0_12px_40px_rgba(11,59,46,0.10)]",
        className,
      )}
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[color:var(--color-brand)] to-[#7AC97D]" />

      {!done ? (
        <form onSubmit={handleSubmit} className="px-5 pb-5 pt-6 sm:px-6">
          <p className="text-[1.15rem] font-bold leading-snug tracking-tight text-ink sm:text-xl">
            {title ?? `Get ${place} coworking prices on WhatsApp`}
          </p>
          <p className="mt-1 text-[0.8125rem] leading-5 text-muted">
            {subtitle ?? "Free shortlist of 3–5 matching spaces · Zero brokerage"}
          </p>

          <div className={cn("mt-4 grid gap-2.5", wide && "lg:grid-cols-2")}>
            <input
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-[0.9375rem] font-medium text-ink outline-none transition placeholder:text-slate-400 focus:border-[color:var(--color-brand)] focus:ring-4 focus:ring-[rgba(76,175,80,0.15)]"
            />
            <div className="flex h-12 w-full items-center rounded-xl border border-slate-200 bg-white px-4 transition focus-within:border-[color:var(--color-brand)] focus-within:ring-4 focus-within:ring-[rgba(76,175,80,0.15)]">
              <span className="mr-2 text-[0.9375rem] font-medium text-slate-500">+91</span>
              <input
                name="phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="WhatsApp number"
                autoComplete="tel-national"
                className="h-full w-full bg-transparent text-[0.9375rem] font-medium text-ink outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          <fieldset className="mt-3.5">
            <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">Seats</legend>
            <div className="flex flex-wrap gap-2">
              {SEAT_OPTIONS.map((opt) => (
                <Chip key={opt} active={seats === opt} onClick={() => setSeats(seats === opt ? "" : opt)}>
                  {opt}
                </Chip>
              ))}
            </div>
          </fieldset>

          {areaChips.length > 1 ? (
            <fieldset className="mt-3">
              <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
                Preferred area
              </legend>
              <div className="flex flex-wrap gap-2">
                {areaChips.map((opt) => (
                  <Chip key={opt} active={area === opt} onClick={() => setArea(area === opt ? "" : opt)}>
                    {displayPlaceName(opt)}
                  </Chip>
                ))}
              </div>
            </fieldset>
          ) : null}

          {error ? <p className="mt-3 text-xs font-medium text-rose-600">{error}</p> : null}

          <button
            type="submit"
            disabled={pending}
            className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--color-brand)] text-[0.9375rem] font-semibold text-white shadow-[0_10px_24px_rgba(76,175,80,0.30)] transition hover:bg-[color:var(--color-accent)] disabled:opacity-70"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pending ? "Sending…" : "Get prices on WhatsApp"}
            {!pending ? <ArrowRight className="h-4 w-4" /> : null}
          </button>
          <p className="mt-2 text-center text-[0.75rem] text-muted">
            {COWORKING_REPLY_PROMISE} ({COWORKING_REPLY_HOURS}) · No spam
          </p>
        </form>
      ) : (
        <div className="px-5 py-8 text-center sm:px-6">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500 text-2xl font-bold text-white">
            ✓
          </div>
          <p className="mt-3 text-lg font-semibold text-ink">Done — we&apos;ve got your request</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-[#555]">
            Our {cityName} advisor will WhatsApp you matching spaces with prices within 15 minutes ({COWORKING_REPLY_HOURS}).
          </p>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onWhatsAppClick("success")}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1ebe5b]"
          >
            <MessageCircle className="h-4 w-4" />
            Chat now on WhatsApp
          </a>
        </div>
      )}

      <div className="border-t border-[#EAE7E0] bg-[#FCFBF8] px-5 py-3.5 text-center text-[0.8125rem] sm:px-6">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onWhatsAppClick("footer")}
          className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline"
        >
          💬 WhatsApp: {COWORKING_PHONE_DISPLAY}
        </a>
        <p className="mt-1 text-xs text-muted">Free. Always.</p>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border-[1.5px] px-3.5 py-1.5 text-[0.8125rem] font-semibold transition",
        active
          ? "border-[color:var(--color-brand)] bg-[#EDF7EE] text-ink"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
      )}
    >
      {children}
    </button>
  );
}
