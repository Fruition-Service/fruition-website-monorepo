// Read-only tools plus two that act. The read tools return data.ts (public pages only) and live booking times.
// send_enquiry hands the enquiry to the same delivery code as the contact form (contactSubmit.ts); book_call records the
// lead and builds the Calendly link exactly as the site's booking card does (bookingLead.ts).
import { BOOKING_REGIONS, prepareBookingLead, resolveBookingRegion } from "@/lib/bookingLead";
import { getAvailableSlots } from "@/lib/calendlyClient";
import { submitContact } from "@/lib/contactSubmit";
import { pushSchedulerLead, type LeadRegion } from "@/lib/leadNotify";
import { REGION_BOOKING, SERVICE_CHOICES } from "@/lib/regionBooking";
import { askCalculator, ESTIMATE_PLATFORMS, quoteEstimate, type EstimatePlatform } from "./calculator";
import { CASE_STUDIES, COMPANY, CONTACT, FAQS, INDUSTRIES, PLATFORMS, PRICING, REGIONS, SERVICES, SITE } from "./data";
import { allow } from "./ratelimit";

type Args = Record<string, unknown>;
/** What the transport knows about the caller: the agent's connection, which is not always where the person is. */
export type CallContext = { ip?: string; country?: string };
type Schema = { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };

/** A message for the caller. `data`, when given, is also returned as structuredContent. */
class UserError extends Error {
  constructor(
    message: string,
    readonly data?: Record<string, unknown>,
  ) {
    super(message);
  }
}

type Annotations = { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean };
const READ_ONLY: Annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WRITES: Annotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };

const text = (args: Args, key: string) => (typeof args[key] === "string" ? (args[key] as string).trim().toLowerCase().slice(0, 200) : "");
const unique = (list: string[]) => [...new Set(list)];
const schema = (properties: Record<string, unknown> = {}, required?: string[]): Schema => ({
  type: "object",
  properties,
  ...(required ? { required } : {}),
  additionalProperties: false,
});

const STOP = new Set("a an and are can do does for from how i in is it of on or our the to us we what who with you your fruition".split(" "));

/** Items ranked by how many of the query's words they contain. No query means everything, in page order. */
function search<T>(items: T[], query: string, haystack: (item: T) => string): T[] {
  const words = query.split(/[^a-z0-9.]+/).filter((w) => w.length > 1 && !STOP.has(w));
  if (!words.length) return items;
  return items
    .map((item) => {
      const hay = haystack(item).toLowerCase();
      return { item, score: words.filter((w) => hay.includes(w)).length };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
}

const AREAS = SERVICES.map((s) => s.area);
const FAQ_TOPICS = unique(FAQS.map((f) => f.topic));

type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Schema;
  annotations: Annotations;
  run: (args: Args, ctx: CallContext) => Record<string, unknown> | Promise<Record<string, unknown>>;
};

const tool = (name: string, title: string, description: string, inputSchema: Schema, run: Tool["run"], annotations = READ_ONLY): Tool => ({
  name,
  title,
  description,
  inputSchema,
  annotations,
  run,
});

// --- send_enquiry -----------------------------------------------------------------------------------------------

export const ENQUIRY_SOURCE = "AI agent via MCP";
/** Real sends allowed per IP per hour. Kept apart from the 120 a minute that covers every request. */
export const ENQUIRY_LIMIT = 5;
const ENQUIRY_WINDOW_MS = 3_600_000;
const MAX_URLS = 2;
const MIN_MESSAGE = 10;
const MAX_MESSAGE = 2000;

const ENQUIRY_EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const ENQUIRY_PHONE = /^[+()\d\s.-]{5,40}$/;

/** One line of plain text: tags, angle brackets and control or invisible characters gone, spaces collapsed, capped. */
function oneLine(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, " ").replace(/[<>]/g, "").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Message text: like oneLine but keeps line breaks (at most one blank line in a row). */
function body(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>]/g, "")
    .replace(/(?!\n)[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const reject = (message: string) => new UserError(message, { sent: false, message });

/** A valid IANA timezone, or "" when absent or unknown. */
function zone(value: unknown): string {
  const z = oneLine(value, 64);
  if (!z) return "";
  try {
    new Intl.DateTimeFormat("en", { timeZone: z });
    return z;
  } catch {
    return "";
  }
}

const countryCode = (value: unknown) => {
  const c = oneLine(value, 2).toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : "";
};

/**
 * Where the person is, for regional routing. A hosted agent (ChatGPT, Claude.ai) connects from its own servers, so the
 * connection's country is only a last resort: the person's own country or timezone wins whenever the agent gives one.
 */
function personPlace(args: Args, ctx: CallContext): { country?: string; timezone?: string } {
  const country = countryCode(args.country);
  const timezone = zone(args.timezone);
  return { country: country || (timezone ? undefined : ctx.country), timezone: timezone || undefined };
}

const PLACE_PROPS = {
  country: { type: "string", minLength: 2, maxLength: 2, description: "Optional. The person's country as a two letter ISO code, for example AU, SG, GB or US. Decides which regional team replies." },
  timezone: { type: "string", maxLength: 64, description: "Optional. The person's IANA timezone, for example Australia/Sydney." },
};

async function sendEnquiry(args: Args, ctx: CallContext): Promise<Record<string, unknown>> {
  if (args.user_confirmed !== true) {
    throw reject("Not sent. Show the person the exact message, ask whether to send it, and call again with user_confirmed true only after they agree.");
  }
  const name = oneLine(args.name, 100);
  if (name.length < 2) throw reject("Not sent. A name is needed.");
  const email = oneLine(args.email, 254);
  if (!ENQUIRY_EMAIL.test(email)) throw reject("Not sent. A valid email address is needed.");
  const message = body(args.message);
  if (message.length < MIN_MESSAGE) throw reject(`Not sent. The message needs at least ${MIN_MESSAGE} characters.`);
  if (message.length > MAX_MESSAGE) throw reject(`Not sent. Keep the message to ${MAX_MESSAGE} characters or fewer.`);
  const links = message.match(/https?:\/\/|www\./gi) ?? [];
  if (links.length > MAX_URLS) throw reject(`Not sent. A message can include at most ${MAX_URLS} links.`);
  if (message.replace(/(https?:\/\/|www\.)\S*/gi, "").trim().length < MIN_MESSAGE) throw reject("Not sent. Say in words what the person needs, not only a link.");
  const phone = oneLine(args.phone, 40);
  if (phone && !ENQUIRY_PHONE.test(phone)) throw reject("Not sent. The phone number looks wrong. Leave it out or give it with the country code.");
  const company = oneLine(args.company, 120);

  // Only a send that is about to happen counts against the limit.
  if (!allow(`mcp-enquiry:${ctx.ip ?? "unknown"}`, ENQUIRY_LIMIT, ENQUIRY_WINDOW_MS)) {
    throw reject(`Not sent. This connection has reached the limit of ${ENQUIRY_LIMIT} enquiries an hour. Email ${CONTACT.email} instead.`);
  }

  const delivered = await submitContact({
    name,
    email,
    company,
    phone,
    message,
    service: "",
    source: ENQUIRY_SOURCE,
    ...personPlace(args, ctx),
    emailSource: ENQUIRY_SOURCE,
  });
  if (!delivered) throw reject(`Not sent. Something went wrong on our side. Email ${CONTACT.email} or book a call at ${CONTACT.book_a_call}.`);
  return { sent: true, message: "Sent. The Fruition team has the enquiry and will reply to the email address given, usually within one business day." };
}

// --- booking ----------------------------------------------------------------------------------------------------

const REGION_NAMES: Record<LeadRegion, string> = {
  APAC: "Australia and New Zealand",
  SEA: "South-East Asia",
  IND: "India and the UAE",
  UK: "UK and Europe",
  NA: "US and Canada",
};
const REGION_LIST = BOOKING_REGIONS.map((r) => `${r} ${REGION_NAMES[r]}`).join(", ");
/** Live Calendly lookups per IP per hour: each one is several API calls. */
const TIMES_LIMIT = 30;
/** Bookings per IP per hour, as for enquiries. */
const BOOKING_LIMIT = 5;

/** "Wed 10 Dec 2026, 14:00" in the given zone, and the zone's YYYY-MM-DD for the same instant. */
function inZone(iso: string, timeZone: string): { label: string; day: string } {
  const d = new Date(iso);
  const label = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return { label, day };
}

async function getBookingTimes(args: Args, ctx: CallContext): Promise<Record<string, unknown>> {
  const place = personPlace(args, ctx);
  const region = resolveBookingRegion({ region: typeof args.region === "string" ? args.region : undefined, ...place });
  const timezone = place.timezone ?? REGION_BOOKING[region].availabilityTimezone;
  const date = typeof args.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(args.date) ? args.date : "";
  const limit = typeof args.limit === "number" && Number.isFinite(args.limit) ? Math.min(50, Math.max(1, Math.floor(args.limit))) : 20;
  const team = { region, team: REGION_NAMES[region], timezone, booking_page: CONTACT.book_a_call };

  if (!allow(`mcp-times:${ctx.ip ?? "unknown"}`, TIMES_LIMIT, ENQUIRY_WINDOW_MS)) {
    throw new UserError("Too many lookups from this connection this hour.", { ...team, times: [], message: `Too many lookups this hour. Book at ${CONTACT.book_a_call}.` });
  }
  const slots = await getAvailableSlots(region);
  const times = slots
    .map((s) => ({ start: s.start, ...inZone(s.start, timezone) }))
    .filter((s) => !date || s.day === date)
    .slice(0, limit)
    .map(({ start, label }) => ({ start, local: label }));
  if (!slots.length) {
    return { ...team, times, message: `No times came back from the calendar just now. Book at ${CONTACT.book_a_call} or email ${CONTACT.email}.` };
  }
  return {
    ...team,
    times,
    ...(times.length ? {} : { message: "No free times on that day. Try another date or leave date out." }),
    note: "A free 30 minute discovery call. Times are in the timezone shown. Use book_call with the start value and this region.",
  };
}

const refuse = (message: string) => new UserError(message, { booked: false, message });

async function bookCall(args: Args, ctx: CallContext): Promise<Record<string, unknown>> {
  if (args.user_confirmed !== true) {
    throw refuse("Not booked. Show the person the time and details, ask whether to book it, and call again with user_confirmed true only after they agree.");
  }
  const region = typeof args.region === "string" && BOOKING_REGIONS.includes(args.region as LeadRegion) ? (args.region as LeadRegion) : null;
  if (!region) throw refuse(`Not booked. Pass the region get_booking_times returned: one of ${BOOKING_REGIONS.join(", ")}.`);
  const timezone = zone(args.timezone);
  if (!timezone) throw refuse("Not booked. A valid IANA timezone is needed, for example Asia/Singapore.");
  const startMs = typeof args.start === "string" ? Date.parse(args.start) : NaN;
  if (Number.isNaN(startMs) || startMs <= Date.now()) throw refuse("Not booked. Pick a future time from get_booking_times.");
  const name = oneLine(args.name, 100);
  if (name.length < 2) throw refuse("Not booked. A name is needed.");
  const email = oneLine(args.email, 254);
  if (!ENQUIRY_EMAIL.test(email)) throw refuse("Not booked. A valid email address is needed.");
  const phone = oneLine(args.phone, 40);
  if (phone && !ENQUIRY_PHONE.test(phone)) throw refuse("Not booked. The phone number looks wrong. Leave it out or give it with the country code.");
  const company = oneLine(args.company, 120);
  const message = body(args.message).slice(0, MAX_MESSAGE);
  if ((message.match(/https?:\/\/|www\./gi) ?? []).length > MAX_URLS) throw refuse(`Not booked. The message can include at most ${MAX_URLS} links.`);
  const services = (Array.isArray(args.services) ? args.services : []).map((s) => oneLine(s, 60)).filter(Boolean).slice(0, 6);

  // The time must still be free on the calendar, or the link would open on "no longer available".
  const slots = await getAvailableSlots(region);
  if (!slots.some((s) => Date.parse(s.start) === startMs)) {
    throw refuse("Not booked. That time is no longer free. Call get_booking_times again and offer the person another time.");
  }
  if (!allow(`mcp-booking:${ctx.ip ?? "unknown"}`, BOOKING_LIMIT, ENQUIRY_WINDOW_MS)) {
    throw refuse(`Not booked. This connection has reached the limit of ${BOOKING_LIMIT} bookings an hour. Book at ${CONTACT.book_a_call}.`);
  }

  const prepared = prepareBookingLead({
    name,
    email,
    company,
    phone,
    services,
    notes: message,
    timezone,
    start: new Date(startMs).toISOString(),
    region,
    source: ENQUIRY_SOURCE,
    country: countryCode(args.country) || undefined,
  });
  if ("error" in prepared) throw refuse(`Not booked. ${prepared.error}`);

  // The team sees the lead now, whether or not the person finishes on Calendly, as on the site.
  await pushSchedulerLead(prepared.lead).catch((err) => console.warn("[mcp] booking lead failed:", err instanceof Error ? err.message : String(err)));

  const when = inZone(prepared.lead.meetingStart ?? new Date(startMs).toISOString(), timezone).label;
  return {
    booked: false,
    confirm_url: prepared.bookingUrl,
    time: `${when} (${timezone})`,
    with: prepared.consultant.name,
    team: REGION_NAMES[prepared.region],
    message:
      "Almost done. Give the person confirm_url: it opens the Fruition calendar with this time and their details filled in, and they press " +
      "Schedule Event to confirm. The team already has their details. A calendar invite follows by email once they confirm.",
  };
}

export const TOOLS: Tool[] = [
  tool(
    "get_services",
    "Services and pricing",
    "What Fruition Services does (monday.com, AI, Atlassian, HubSpot, integrations and automation, software licences), with the public page for each service and the published starting prices.",
    schema({ area: { type: "string", enum: AREAS, description: "Only this service area." } }),
    (args) => {
      const area = text(args, "area");
      if (area && !AREAS.includes(area)) throw new UserError(`Unknown area. Use one of: ${AREAS.join(", ")}.`);
      return { company: COMPANY, services: area ? SERVICES.filter((s) => s.area === area) : SERVICES, pricing: PRICING };
    },
  ),
  tool(
    "get_platforms",
    "Platforms and partnerships",
    "The software platforms Fruition works on and its partner status with each, as published on the partnerships pages.",
    schema({ query: { type: "string", description: "Platform name or group, for example HubSpot, cloud or automation." } }),
    (args) => {
      const query = text(args, "query");
      const platforms = search(PLATFORMS, query, (p) => `${p.name} ${p.group} ${p.status}`);
      return { total: platforms.length, platforms, url: `${SITE}/partnerships` };
    },
  ),
  tool(
    "get_industries",
    "Industries",
    "The industries Fruition has a public page for, plus the AI use case library.",
    schema({ query: { type: "string", description: "Industry, for example construction or healthcare." } }),
    (args) => {
      const industries = search(INDUSTRIES, text(args, "query"), (i) => `${i.name} ${i.summary}`);
      return {
        total: industries.length,
        industries,
        ai_use_cases: { summary: "279 builds across 12 industries.", url: `${SITE}/ai-use-cases` },
      };
    },
  ),
  tool(
    "get_regions",
    "Regions and offices",
    "Where Fruition works (Australia, Singapore, the Philippines, India and the UAE, the UK and EMEA, North America), with the office and public page for each.",
    schema({ region: { type: "string", description: "Country, city or region, for example Australia, London or Southeast Asia." } }),
    (args) => {
      const query = text(args, "region");
      const regions = search(REGIONS, query, (r) => `${r.id} ${r.name} ${r.group} ${r.office.city} ${r.cities.join(" ")}`);
      // An unmatched place still gets the full list, so the reader can pick the nearest one.
      return regions.length ? { regions } : { matched: false, regions: REGIONS };
    },
  ),
  tool(
    "search_case_studies",
    "Search case studies",
    "Search Fruition's public customer case studies by client, industry, product or use case. Returns short entries; use get_case_study for the full story.",
    schema({ query: { type: "string", description: "Words to look for, for example construction, CRM or events. Leave empty to list all." } }),
    (args) => {
      const found = search(CASE_STUDIES, text(args, "query"), (c) =>
        [c.client, c.sector, c.product, c.useCase, c.location, c.services, c.challenge, c.solution].join(" "),
      );
      return {
        total: found.length,
        case_studies: found.map(({ slug, client, sector, product, useCase, location, results, url }) => ({ slug, client, sector, product, useCase, location, results, url })),
        url: `${SITE}/customer-testimonials`,
      };
    },
  ),
  tool(
    "get_case_study",
    "Case study",
    "One public case study in full: challenge, solution, results and customer quote, in the site's own words.",
    schema({ slug: { type: "string", enum: CASE_STUDIES.map((c) => c.slug), description: "Slug from search_case_studies." } }, ["slug"]),
    (args) => {
      const slug = text(args, "slug");
      const found = CASE_STUDIES.find((c) => c.slug === slug);
      if (!found) throw new UserError(`No case study with that slug. Use one of: ${CASE_STUDIES.map((c) => c.slug).join(", ")}.`);
      return { case_study: found };
    },
  ),
  tool(
    "get_faqs",
    "Frequently asked questions",
    "Questions and answers published on fruitionservices.io about the company, pricing, AI, Atlassian, HubSpot, integrations, training and partnerships.",
    schema({
      query: { type: "string", description: "Words to look for in the question or answer." },
      topic: { type: "string", enum: FAQ_TOPICS, description: "Only this topic." },
      limit: { type: "integer", minimum: 1, maximum: 60, description: "How many to return. Default 10." },
    }),
    (args) => {
      const topic = text(args, "topic");
      if (topic && !FAQ_TOPICS.includes(topic)) throw new UserError(`Unknown topic. Use one of: ${FAQ_TOPICS.join(", ")}.`);
      const limit = typeof args.limit === "number" && Number.isFinite(args.limit) ? Math.min(60, Math.max(1, Math.floor(args.limit))) : 10;
      const found = search(
        FAQS.filter((f) => !topic || f.topic === topic),
        text(args, "query"),
        (f) => `${f.question} ${f.answer}`,
      );
      return { total: found.length, faqs: found.slice(0, limit), topics: FAQ_TOPICS };
    },
  ),
  tool(
    "get_contact",
    "Contact details",
    "How to get in touch with Fruition: booking link, email, phone, offices, and the privacy and terms pages. To book a call here, use get_booking_times then book_call.",
    schema(),
    () => ({ ...CONTACT, offices: REGIONS.map((r) => r.office) }),
  ),
  tool(
    "send_enquiry",
    "Send an enquiry",
    "Sends an enquiry to the Fruition Services team on the person's behalf. The team replies by email, usually within one business day. " +
      "Before calling: ask the person for their name, email address and what they need, and any phone number or company they want to share. " +
      "Show them the exact message you will send, get a clear yes, then call this once. Never invent or guess contact details, never call it " +
      "to test the tool, and never call it without the person's agreement. For a quick question, use the read-only tools first.",
    schema(
      {
        name: { type: "string", minLength: 2, maxLength: 100, description: "The person's full name." },
        email: { type: "string", format: "email", maxLength: 254, description: "The email address the team should reply to. Must be the person's own." },
        message: { type: "string", minLength: MIN_MESSAGE, maxLength: MAX_MESSAGE, description: "What the person needs, in their words. 10 to 2000 characters, at most 2 links." },
        phone: { type: "string", maxLength: 40, description: "Optional. Phone number with country code." },
        company: { type: "string", maxLength: 120, description: "Optional. The person's company." },
        ...PLACE_PROPS,
        user_confirmed: {
          type: "boolean",
          description: "Set true only after the user has seen the exact text and agreed to send it. Never call this on your own.",
        },
      },
      ["name", "email", "message", "user_confirmed"],
    ),
    sendEnquiry,
    WRITES,
  ),
  tool(
    "get_booking_times",
    "Free call times",
    "Free times for a free 30 minute discovery call with Fruition, live from the team's booking calendar for the person's region. " +
      "Pass the person's timezone (and country if known) so the times and the regional team are right for them. Then use book_call.",
    schema({
      timezone: { type: "string", maxLength: 64, description: "The person's IANA timezone, for example Europe/London. Times are shown in it." },
      country: PLACE_PROPS.country,
      region: { type: "string", enum: BOOKING_REGIONS, description: `Optional. Pick the regional team directly: ${REGION_LIST}.` },
      date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Optional. Only this day (YYYY-MM-DD, in the person's timezone)." },
      limit: { type: "integer", minimum: 1, maximum: 50, description: "How many times to return. Default 20." },
    }),
    getBookingTimes,
  ),
  tool(
    "book_call",
    "Book a call",
    "Books a free 30 minute discovery call for the person on the Fruition team's calendar. The team gets their details at once, and the " +
      "result is a Calendly link with the time and details filled in: the person opens it and presses Schedule Event to confirm. " +
      "Before calling: get a time from get_booking_times, ask for their name, email, company and what they need, show them the details, " +
      "get a clear yes, then call this once. Never invent contact details or call it to test.",
    schema(
      {
        start: { type: "string", maxLength: 40, description: "The slot's start exactly as get_booking_times returned it." },
        timezone: { type: "string", maxLength: 64, description: "The person's IANA timezone, the same one used for get_booking_times." },
        region: { type: "string", enum: BOOKING_REGIONS, description: "The region get_booking_times returned." },
        name: { type: "string", minLength: 2, maxLength: 100, description: "The person's full name." },
        email: { type: "string", format: "email", maxLength: 254, description: "The person's own email address." },
        company: { type: "string", maxLength: 120, description: "The person's company." },
        phone: { type: "string", maxLength: 40, description: "Optional. Phone number with country code." },
        services: {
          type: "array",
          maxItems: 6,
          items: { type: "string", maxLength: 60 },
          description: `Optional. What the call is about, for example ${[...SERVICE_CHOICES].join(", ")}.`,
        },
        message: { type: "string", maxLength: MAX_MESSAGE, description: "Optional. What the person wants to cover, in their words." },
        user_confirmed: { type: "boolean", description: "Set true only after the person has seen the time and details and agreed. Never call this on your own." },
      },
      ["start", "timezone", "region", "name", "email", "user_confirmed"],
    ),
    bookCall,
    WRITES,
  ),
  tool(
    "ask_implementation_calculator",
    "Ask the Implementation Calculator",
    "Asks Fruit's Implementation Calculator (the assistant on fruitionservices.io/ask-fruit) a question about platforms, packages, fit and scope, " +
      "and returns its answer, grounded in Fruition's published knowledge. Answers are guidance, not a binding quote. Leave conversation_id out to start " +
      "a new conversation; pass the one returned to follow up. For a plain price table use build_quote_estimate or get_services instead. Slower than the other tools.",
    schema(
      {
        question: { type: "string", minLength: 3, maxLength: 4000, description: "The question or the situation to evaluate, in plain words." },
        conversation_id: { type: "string", maxLength: 80, description: "Optional. The conversation_id from an earlier answer, to continue it." },
      },
      ["question"],
    ),
    async (args, ctx) => {
      const question = typeof args.question === "string" ? args.question.trim() : "";
      if (question.length < 3) throw new UserError("Ask a question first.");
      const ip = ctx.ip ?? "unknown";
      if (!allow(`mcp-calc:${ip}`, 10, 3_600_000)) throw new UserError("Too many Implementation Calculator questions this hour. Try again later.");
      const conversationId = typeof args.conversation_id === "string" && args.conversation_id.trim() ? args.conversation_id.trim() : undefined;
      const result = await askCalculator(question, conversationId, ip);
      if (!result.ok) throw new UserError(result.message);
      const { ok: _ok, ...data } = result;
      return data;
    },
  ),
  tool(
    "build_quote_estimate",
    "Build a quote estimate",
    "Builds a starting-price estimate for a Fruition engagement from the published package prices: the matching package, its from-price, billing, " +
      "assumptions and what is excluded. It is an estimate from published prices, not a binding quote, and software licences are extra. " +
      "Give the platform and, for monday.com, the number of users and teams. Then offer get_booking_times to confirm scope on a free call.",
    schema(
      {
        platform: { type: "string", enum: [...ESTIMATE_PLATFORMS], description: "What the work is on." },
        users: { type: "integer", minimum: 1, maximum: 100000, description: "Number of people who will use it. Picks the monday.com package." },
        teams: { type: "integer", minimum: 1, maximum: 1000, description: "Number of teams or departments involved." },
        goals: { type: "string", maxLength: 500, description: "Optional. What they want to achieve, echoed back in the estimate." },
        region: { type: "string", maxLength: 60, description: "Optional. Country or region, echoed back." },
      },
      ["platform"],
    ),
    (args) => {
      const platform = ESTIMATE_PLATFORMS.find((p) => p === args.platform) as EstimatePlatform | undefined;
      if (!platform) throw new UserError(`platform must be one of: ${ESTIMATE_PLATFORMS.join(", ")}.`);
      const int = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : undefined);
      const str = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
      return quoteEstimate({ platform, users: int(args.users), teams: int(args.teams), goals: str(args.goals, 500), region: str(args.region, 60) });
    },
  ),
];

export type ToolResult = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

export async function callTool(name: string, args: Args, ctx: CallContext = {}): Promise<ToolResult> {
  const found = TOOLS.find((t) => t.name === name);
  try {
    if (!found) throw new UserError(`Unknown tool: ${name}`);
    const result = await found.run(args, ctx);
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  } catch (error) {
    if (error instanceof UserError && error.data) {
      return { content: [{ type: "text", text: JSON.stringify(error.data) }], structuredContent: error.data, isError: true };
    }
    const message = error instanceof UserError ? error.message : `Something went wrong. Email ${CONTACT.email}.`;
    return { content: [{ type: "text", text: message }], isError: true };
  }
}
