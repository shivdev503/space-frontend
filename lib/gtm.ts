/** SpaceWallah's Google Tag Manager container (public; it is in every page's HTML). */
const PRODUCTION_GTM_ID = "GTM-5KBTG2RB";

/**
 * Container ID: NEXT_PUBLIC_GTM_ID when set, otherwise SpaceWallah's container in production builds.
 * Local `next dev` loads no GTM unless the env var is set, so testing doesn't count as real visits or leads.
 */
export const GTM_ID =
  process.env.NEXT_PUBLIC_GTM_ID?.trim() || (process.env.NODE_ENV === "production" ? PRODUCTION_GTM_ID : "");

export function isGtmEnabled(): boolean {
  return GTM_ID.length > 0;
}

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

/** Push a custom event or variables into the GTM dataLayer. */
export function pushDataLayer(payload: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
}
