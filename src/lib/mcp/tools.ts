// The eight read-only tools. Everything they return comes from data.ts (public pages only).
import { CASE_STUDIES, COMPANY, CONTACT, FAQS, INDUSTRIES, PLATFORMS, PRICING, REGIONS, SERVICES, SITE } from "./data";

type Args = Record<string, unknown>;
type Schema = { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };

class UserError extends Error {}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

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

type Tool = { name: string; title: string; description: string; inputSchema: Schema; annotations: typeof READ_ONLY; run: (args: Args) => Record<string, unknown> };

const tool = (name: string, title: string, description: string, inputSchema: Schema, run: Tool["run"]): Tool => ({
  name,
  title,
  description,
  inputSchema,
  annotations: READ_ONLY,
  run,
});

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
    "How to get in touch with Fruition: booking link, email, phone, offices, and the privacy and terms pages.",
    schema(),
    () => ({ ...CONTACT, offices: REGIONS.map((r) => r.office) }),
  ),
];

export type ToolResult = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

export function callTool(name: string, args: Args): ToolResult {
  const found = TOOLS.find((t) => t.name === name);
  try {
    if (!found) throw new UserError(`Unknown tool: ${name}`);
    const result = found.run(args);
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  } catch (error) {
    const message = error instanceof UserError ? error.message : `Something went wrong. Email ${CONTACT.email}.`;
    return { content: [{ type: "text", text: message }], isError: true };
  }
}
