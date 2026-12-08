/**
 * Client: POST to our Next route `/api/user/enquiry` (includes cookies).
 */

import { withAdAttribution } from "@/lib/ad-attribution";
import { pushDataLayer } from "@/lib/gtm";

const JSON_HDR = { "Content-Type": "application/json" };

export class UserEnquiryError extends Error {
  readonly status: number;
  readonly needLogin: boolean;

  constructor(message: string, status: number, needLogin: boolean) {
    super(message);
    this.name = "UserEnquiryError";
    this.status = status;
    this.needLogin = needLogin;
  }
}

/** Text field of the enquiry body, trimmed, or undefined. */
function field(body: Record<string, unknown>, key: string): string | undefined {
  const v = body[key];
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

/**
 * Sends an enquiry from any form on the site. On success it fires the `lead_submitted` dataLayer
 * event (the Google Ads / GA4 lead conversion in GTM). The lead's page URL carries any saved
 * Google Ads click ID / UTM tags, so leads from ads can be told apart in the admin.
 */
export async function submitUserEnquiry(
  body: Record<string, unknown>,
): Promise<void> {
  const pageUrl = field(body, "mx_Page_Url") ?? (typeof window !== "undefined" ? window.location.href : undefined);
  const sent = pageUrl && typeof window !== "undefined" ? { ...body, mx_Page_Url: withAdAttribution(pageUrl) } : body;

  const res = await fetch("/api/user/enquiry", {
    method: "POST",
    credentials: "include",
    headers: JSON_HDR,
    body: JSON.stringify(sent),
  });

  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    need_login?: boolean;
  };

  if (!res.ok) {
    throw new UserEnquiryError(
      typeof data.message === "string" ? data.message : `Enquiry failed (HTTP ${res.status}).`,
      res.status,
      data.need_login === true || res.status === 401,
    );
  }

  pushDataLayer({
    event: "lead_submitted",
    lead_space_type: field(body, "mx_Space_Type") ?? field(body, "interested_in") ?? "",
    lead_city: field(body, "city") ?? "",
    lead_page_path: typeof window !== "undefined" ? window.location.pathname : "",
  });
}
