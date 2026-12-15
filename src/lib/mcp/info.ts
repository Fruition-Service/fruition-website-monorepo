import { CONTACT, SITE } from "./data";

export const MCP_URL = `${SITE}/api/mcp`;
export const REGISTRY_NAME = "io.fruitionservices/fruition";

export const SERVER_INFO = {
  name: "fruition",
  title: "Fruition Services",
  version: "1.3.0",
  websiteUrl: SITE,
};

export const DESCRIPTION =
  "Public information about Fruition Services, a software implementation and AI consultancy: services, partnerships, industries, regions, case studies, FAQs, contact details and free call times. Includes the Implementation Calculator (ask_implementation_calculator) and a quote estimate builder (build_quote_estimate); estimates are not binding quotes. Read-only except send_enquiry and book_call, which send an enquiry or book a discovery call once the user has agreed to it.";

export const INSTRUCTIONS =
  `${DESCRIPTION} Use the page URL on each result as the source. Prices are published starting prices, not quotes. `+
  `For scope or cost questions use ask_implementation_calculator, or build_quote_estimate for a priced estimate; always tell the user it is an estimate, not a binding quote. ` +
  `To send an enquiry, ask the user for their details, show them the exact message, get a yes, then call send_enquiry once with user_confirmed true. ` +
  `To book a call, get times with get_booking_times (pass the person's timezone), agree one with them, then call book_call once with user_confirmed true and give them the confirm_url it returns. ` +
  `Never send or book for testing and never invent contact details. Otherwise send people to ${CONTACT.book_a_call} or ${CONTACT.email}.`;
