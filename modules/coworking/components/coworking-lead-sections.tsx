import { ReactNode } from "react";

import { type BreadcrumbItem, Breadcrumbs } from "@/components/seo/breadcrumbs";
import { Container } from "@/components/ui/container";
import { COWORKING_REPLY_HOURS } from "@/lib/coworking-contact";
import { CoworkingLeadForm } from "@/modules/coworking/components/coworking-lead-form";
import type { FAQItem } from "@/types";
import { formatCurrency } from "@/utils/format";

type CityLeadProps = {
  citySlug: string;
  cityName: string;
  /** Area chip labels for the form (popular localities). */
  areas: string[];
};

function trustPoints(count: number | null, minPrice: number | null): string[] {
  return [
    count ? `${count} verified spaces` : "Verified spaces only",
    minPrice ? `From ${formatCurrency(minPrice)}/month` : "Real prices, no hidden costs",
    "Zero brokerage",
    "Free site visits",
  ];
}

/** Top of the coworking city page: headline, trust points and the lead form beside it (under it on mobile). */
export function CoworkingCityHero({
  title,
  breadcrumbs,
  citySlug,
  cityName,
  areas,
  count,
  minPrice,
  children,
}: CityLeadProps & {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  count: number | null;
  minPrice: number | null;
  /** Popular localities rail, shown under the hero. */
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden pb-2 pt-5 sm:pb-4 sm:pt-10">
      <div className="absolute inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(circle_at_top_left,rgba(76,175,80,0.12),transparent_38%),linear-gradient(180deg,#f6fbf7_0%,#ffffff_92%)]" />
      <Container>
        <Breadcrumbs items={breadcrumbs} className="mb-3 sm:mb-4" />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-12">
          <div className="min-w-0 lg:pt-4">
            <h1 className="font-display text-[1.6rem] leading-[1.12] tracking-[-0.04em] text-ink sm:text-5xl">{title}</h1>
            <p className="mt-2.5 max-w-xl text-[0.9375rem] leading-6 text-muted sm:mt-4 sm:text-lg sm:leading-8">
              Tell us your seats and area. We WhatsApp you 3–5 matching spaces with real prices — free.
            </p>
            <ul className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-1.5 sm:mt-6 sm:max-w-xl sm:gap-y-2.5">
              {trustPoints(count, minPrice).map((line) => (
                <li key={line} className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink sm:text-[0.9375rem]">
                  <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-500 text-[0.625rem] text-white sm:h-5 sm:w-5 sm:text-xs">
                    ✓
                  </span>
                  {line}
                </li>
              ))}
            </ul>
            <div className="mt-8 hidden lg:block">
              <HowItWorksSteps compact />
            </div>
          </div>
          <CoworkingLeadForm citySlug={citySlug} cityName={cityName} areas={areas} placement="coworking_hero" />
        </div>
        {children ? <div className="mt-6 w-full min-w-0 sm:mt-8">{children}</div> : null}
      </Container>
    </section>
  );
}

/** Full-width lead card placed inside the listing grid. */
export function CoworkingInlineLead({ citySlug, cityName, areas, areaName }: Partial<CityLeadProps> & { citySlug: string; cityName: string; areaName?: string }) {
  return (
    <CoworkingLeadForm
      citySlug={citySlug}
      cityName={cityName}
      areas={areas}
      areaName={areaName}
      placement="coworking_inline"
      layout="wide"
      title="Not sure which one fits?"
      subtitle={`Tell us your seats and area — we'll WhatsApp you a shortlist of 3–5 ${areaName ?? cityName} spaces with prices.`}
      className="mx-auto max-w-3xl"
    />
  );
}

const STEPS = [
  { title: "Share your needs", body: "Seats, area and budget — takes 30 seconds." },
  { title: "Get a shortlist on WhatsApp", body: "3–5 matching spaces with real prices, within 15 minutes." },
  { title: "Visit free, move in", body: "We book the visits and negotiate. You pay no brokerage." },
] as const;

function HowItWorksSteps({ compact = false }: { compact?: boolean }) {
  return (
    <ol className={compact ? "grid gap-4" : "grid gap-5"}>
      {STEPS.map((step, i) => (
        <li key={step.title} className="flex gap-3.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[color:var(--color-brand)] text-sm font-bold text-white">
            {i + 1}
          </span>
          <div>
            <p className="font-semibold text-ink">{step.title}</p>
            <p className="mt-0.5 text-sm leading-6 text-muted">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** "How it works" with a second lead form, placed before the FAQs. */
export function CoworkingLeadSection({
  citySlug,
  cityName,
  areas,
  areaName,
}: CityLeadProps & { areaName?: string }) {
  const place = areaName ? `${areaName}, ${cityName}` : cityName;
  return (
    <section className="bg-[#F5F9F7] py-14 sm:py-20">
      <Container>
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-brand)]">How it works</p>
            <h2 className="mt-3 font-display text-3xl leading-tight text-ink sm:text-[2.25rem]">
              Let a SpaceWallah advisor shortlist {place} coworking for you
            </h2>
            <div className="mt-7">
              <HowItWorksSteps />
            </div>
          </div>
          <CoworkingLeadForm
            citySlug={citySlug}
            cityName={cityName}
            areas={areas}
            areaName={areaName}
            placement="coworking_section"
          />
        </div>
      </Container>
    </section>
  );
}

/** Questions that stop people from enquiring; shown before the city's own FAQs. */
export function coworkingObjectionFaqs(cityName: string): FAQItem[] {
  return [
    {
      id: "sw-free",
      question: "Is SpaceWallah free to use?",
      answer: `Yes. Our advice, shortlist and site visits are free for you, and you pay no brokerage. We are paid by the coworking operators we work with, so the price you pay is the operator's price.`,
    },
    {
      id: "sw-speed",
      question: "How fast will I get prices?",
      answer: `Share your seats and area and our ${cityName} advisor will WhatsApp you matching spaces with prices within 15 minutes (${COWORKING_REPLY_HOURS}). Requests outside these hours are answered first thing the next working morning.`,
    },
    {
      id: "sw-visit",
      question: "Can I visit the spaces before I pay?",
      answer: `Yes. We arrange free site visits to the spaces you shortlist, so you can see the desks, cabins and amenities before you sign anything.`,
    },
    {
      id: "sw-negotiate",
      question: "Can you get me a better deal?",
      answer: `Often, yes. We work with operators across ${cityName} and ask for the best available price, offers or a lock-in that suits you — at no cost to you.`,
    },
  ];
}
