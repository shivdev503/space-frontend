/**
 * Real customer reviews from SpaceWallah's Google Business Profile, quoted as written.
 * Only add reviews that are actually on the profile; the review sections read from here.
 */
export type GoogleReview = {
  name: string;
  rating: number;
  text: string;
  /** What the customer took through us; decides where the review is shown first. */
  topic: "virtual-office" | "office" | "property";
};

export const GOOGLE_REVIEWS: readonly GoogleReview[] = [
  {
    name: "Bobby Yadav",
    rating: 5,
    text: "Got my virtual office from Spacewallah in 2 days. The Guy Rohan was very supportive and responsive.",
    topic: "virtual-office",
  },
  {
    name: "Lokesh Rana",
    rating: 5,
    text: "I was looking for business address for my startup and GOT the premium address in gurgaon.",
    topic: "virtual-office",
  },
  {
    name: "Arpit Singh",
    rating: 5,
    text: "Great experience with spacewallah :) Excellent virtual office service. Highly recommended!",
    topic: "virtual-office",
  },
  {
    name: "Ashvinee",
    rating: 5,
    text: "I was looking for a office space for my team and got a best office beyond my expectations all thanks to Spacewallah team 👏",
    topic: "office",
  },
  {
    name: "Chappu Yadav",
    rating: 5,
    text: "I had a great experience with SpaceWallah to find a property. They were nice and helpful. They understood what I wanted and showed me good options. It made everything easy for me. Good experience.",
    topic: "property",
  },
];

/** The reviews with the given topic first, the rest after (each group keeps its order). */
export function googleReviewsFor(topic: GoogleReview["topic"]): GoogleReview[] {
  return [...GOOGLE_REVIEWS.filter((r) => r.topic === topic), ...GOOGLE_REVIEWS.filter((r) => r.topic !== topic)];
}

/** Average star rating across all the reviews above, e.g. 5. */
export const GOOGLE_REVIEW_AVERAGE =
  GOOGLE_REVIEWS.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, GOOGLE_REVIEWS.length);

export function reviewerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
