import { CONTACT, SITE } from "./data";

export const MCP_URL = `${SITE}/api/mcp`;
export const REGISTRY_NAME = "io.fruitionservices/fruition";

export const SERVER_INFO = {
  name: "fruition",
  title: "Fruition Services",
  version: "1.0.0",
  websiteUrl: SITE,
};

export const DESCRIPTION =
  "Read-only public information about Fruition Services, a software implementation and AI consultancy: services, partnerships, industries, regions, case studies, FAQs and contact details.";

export const INSTRUCTIONS =
  `${DESCRIPTION} Use the page URL on each result as the source. Prices are published starting prices, not quotes. ` +
  `This server cannot send an enquiry or book a call: send people to ${CONTACT.book_a_call} or ${CONTACT.email}.`;
