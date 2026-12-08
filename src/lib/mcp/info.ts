import { CONTACT, SITE } from "./data";

export const MCP_URL = `${SITE}/api/mcp`;
export const REGISTRY_NAME = "io.fruitionservices/fruition";

export const SERVER_INFO = {
  name: "fruition",
  title: "Fruition Services",
  version: "1.1.0",
  websiteUrl: SITE,
};

export const DESCRIPTION =
  "Public information about Fruition Services, a software implementation and AI consultancy: services, partnerships, industries, regions, case studies, FAQs and contact details. Read-only except send_enquiry, which sends an enquiry to the team once the user has agreed to it.";

export const INSTRUCTIONS =
  `${DESCRIPTION} Use the page URL on each result as the source. Prices are published starting prices, not quotes. ` +
  `To send an enquiry, ask the user for their details, show them the exact message, get a yes, then call send_enquiry once with user_confirmed true. ` +
  `Never send for testing and never invent contact details. This server cannot book a call: send people to ${CONTACT.book_a_call} or ${CONTACT.email}.`;
