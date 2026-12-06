/** The company behind SpaceWallah. The About page and the Organization schema both read from here. */
export const COMPANY = {
  brand: "SpaceWallah",
  legalName: "Spacewallah Enterprises",
  gstin: "09NEHPK6300D1ZI",
  /** Leadership, in the order shown on the About page. The first is the Organization schema's main founder. */
  founders: [
    { id: "shivam-maheshwari", name: "Shivam Maheshwari", role: "Founder & CEO", photo: "/shivam-maheshwari-founder-ceo.webp" },
    { id: "komal-raj", name: "Komal Raj", role: "Co-founder", photo: "/komal-raj-founder.webp" },
  ],
  office: {
    street: "Unit 309, 3rd Floor, Tower A, ElevenBay (formerly SAS Tower)",
    area: "Near Medanta Hospital, Medicity, Sector 38",
    city: "Gurugram",
    state: "Haryana",
    postalCode: "122018",
  },
  registered: {
    street: "Sahaswan",
    city: "Badaun",
    state: "Uttar Pradesh",
    postalCode: "243638",
  },
} as const;

/** Opens Google Maps on the office address. */
export const OFFICE_MAP_HREF = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `ElevenBay Tower A, ${COMPANY.office.area}, ${COMPANY.office.city}, ${COMPANY.office.state} ${COMPANY.office.postalCode}`,
)}`;
