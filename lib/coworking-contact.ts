/**
 * Phone and WhatsApp for coworking pages (city and area pages, listing cards).
 * The site-wide number stays in contact-data.
 */
export const COWORKING_PHONE = "8796483232";
export const COWORKING_PHONE_DISPLAY = "+91 87964 83232";
export const COWORKING_CALL_HREF = `tel:+91${COWORKING_PHONE}`;

/** Promise shown next to the forms; keep in line with what the sales team can do. */
export const COWORKING_REPLY_PROMISE = "Reply on WhatsApp within 15 minutes";
export const COWORKING_REPLY_HOURS = "Mon – Sat, 9 AM – 8 PM";

/** WhatsApp chat link with a ready-made first message (for a city and area, or one space). */
export function coworkingWhatsAppHref(cityName?: string, areaName?: string, spaceName?: string): string {
  const place = [areaName, cityName].filter(Boolean).join(", ");
  const text = spaceName
    ? `Hi SpaceWallah, I'd like prices and availability for ${spaceName}.`
    : place
      ? `Hi SpaceWallah, I'm looking for a coworking space in ${place}. Please share options and prices.`
      : "Hi SpaceWallah, I'm looking for a coworking space. Please share options and prices.";
  return `https://wa.me/91${COWORKING_PHONE}?text=${encodeURIComponent(text)}`;
}
