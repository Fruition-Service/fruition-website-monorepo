/**
 * The product a page sells, so its booking card can open with that product
 * already picked under "What should we prepare for?".
 *
 * Before this, every page offered the same fixed chips, so a visitor booking
 * from the Grok Bot page had no Grok option and picked "Claude, OpenAI, Other"
 * (a real lead, 8 Dec 2026). The name chosen here is what lands in the ILE
 * board's Service Interest dropdown, so keep names stable: renaming one starts
 * a new label on the board.
 *
 * Names that match a stock chip in BookingSection (monday.com, HubSpot,
 * ClickUp, Make, n8n, Aircall, Claude, OpenAI) select that chip. Any other name
 * is added as an extra chip at the front of the row, drawn with the page's nav
 * logo (NavIcon by href).
 */
const ROUTE_PRODUCTS: Array<[prefix: string, product: string]> = [
  // Platforms with a stock chip
  ["/hubspot-consulting", "HubSpot"],
  ["/partnerships/certified-hubspot-partner", "HubSpot"],
  ["/partnerships/certified-clickup-partner", "ClickUp"],
  ["/partnerships/make-partners", "Make"],
  ["/partnerships/n8n-integration-partner", "n8n"],
  ["/partnerships/aircall-partner", "Aircall"],
  ["/partnerships/anthropic-claude-partner", "Claude"],
  ["/partnerships/openai-chatgpt-partner", "OpenAI"],
  ["/partnerships/monday-consulting-partner", "monday.com"],
  // Partner pages whose product is not a stock chip
  ["/atlassian-consulting", "Atlassian"],
  ["/partnerships/grok-bot-partner", "Grok Bot"],
  ["/partnerships/meta-muse-partner", "Meta Muse"],
  ["/partnerships/openclaw-partner", "OpenClaw"],
  ["/partnerships/vapi-partner", "Vapi"],
  ["/partnerships/elevenlabs-partner", "ElevenLabs"],
  ["/partnerships/clay-partner", "Clay"],
  ["/partnerships/supabase-partner", "Supabase"],
  ["/partnerships/google-gemini-vertex-ai-partner", "Google Gemini"],
  ["/partnerships/google-cloud-partner", "Google Cloud"],
  ["/partnerships/aws-partner", "AWS"],
  ["/partnerships/microsoft-azure-partner", "Microsoft Azure"],
  ["/partnerships/microsoft-copilot-partner", "Microsoft Copilot"],
  ["/integrations/whatsapp", "WhatsApp"],
  ["/integrations/line", "LINE"],
  ["/integrations/viber", "Viber"],
  ["/integrations/zapier", "Zapier"],
  // monday.com pages: region partner, industry, solution and CRM pages
  ["/monday-consulting-solutions", "monday.com"],
  ["/monday-crm-consulting", "monday.com"],
]

/** monday.com pages that follow the `/monday-for-*` and `/monday-partner-*` naming. */
const MONDAY_PAGE = /^\/monday-(for|partner)-[a-z-]+$/

/** Every product name a page can preselect, for syncing the board's dropdown labels. */
export const PAGE_PRODUCT_NAMES: string[] = [...new Set(ROUTE_PRODUCTS.map(([, name]) => name))]

/** The product the page at `pathname` sells, or null for general pages (home, contact, blog). */
export function pageProduct(pathname: string | null | undefined): string | null {
  if (!pathname) return null
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  for (const [prefix, product] of ROUTE_PRODUCTS) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return product
  }
  if (MONDAY_PAGE.test(path)) return "monday.com"
  return null
}
