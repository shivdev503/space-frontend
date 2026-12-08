/**
 * Remembers where a visitor came from (Google Ads click IDs and UTM tags) so an enquiry sent
 * later in the visit, even pages later, can be traced back to the ad that brought them.
 * Stored in the visitor's browser for 90 days (Google's click ID lifetime); the latest ad click wins.
 */
const STORAGE_KEY = "sw_ad_attribution";
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

/** Query parameters worth keeping, in the order they're added to the lead's page URL. */
const PARAMS = ["gclid", "gbraid", "wbraid", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

type Stored = { params: Record<string, string>; at: number };

/** Save ad parameters from the current URL, if it has any. Safe to call on every page view. */
export function captureAdAttribution(): void {
  if (typeof window === "undefined") return;
  const url = new URLSearchParams(window.location.search);
  const params: Record<string, string> = {};
  for (const key of PARAMS) {
    const value = url.get(key)?.trim();
    if (value) params[key] = value.slice(0, 300);
  }
  if (Object.keys(params).length === 0) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ params, at: Date.now() } satisfies Stored));
  } catch {
    /* storage blocked (private mode etc.): the lead is still sent, just without the ad tag */
  }
}

/** The saved ad parameters, or an empty object when there are none or they've expired. */
export function readAdAttribution(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const stored = JSON.parse(raw) as Partial<Stored>;
    if (!stored?.params || typeof stored.at !== "number" || Date.now() - stored.at > MAX_AGE_MS) return {};
    return stored.params;
  } catch {
    return {};
  }
}

/**
 * `pageUrl` with the saved ad parameters added (ones already in the URL are kept as they are),
 * so the lead's "Page URL" in the admin shows e.g. `…/coworking/noida?gclid=…&utm_campaign=…`.
 */
export function withAdAttribution(pageUrl: string): string {
  const params = readAdAttribution();
  if (Object.keys(params).length === 0) return pageUrl;
  try {
    const url = new URL(pageUrl, window.location.origin);
    for (const key of PARAMS) {
      if (params[key] && !url.searchParams.has(key)) url.searchParams.set(key, params[key]);
    }
    return url.toString();
  } catch {
    return pageUrl;
  }
}
