// Screens inbound website form submissions so sales pitches don't reach the
// sales team as new leads. Same OpenRouter setup as claudeClient.ts (one
// account, model swappable via env without touching code).
//
// The only question is which way the sale goes: is the sender trying to buy
// from or get help from Fruition ("lead"), or trying to sell to, pitch, or
// work for Fruition ("pitch")? Pitches land on the CRM with Status SPAM
// (see leadNotify) instead of New Lead and never reach a regional CRM.
//
// Fail-open by design: any error, timeout, or unparseable reply classifies as
// "lead". A junk item in the CRM beats a lost prospect.
//
// Spam/fake detection is OFF: calling a real enquiry a lookalike-domain scam
// is a judgment humans should make, and a false positive quietly buries a real
// prospect (PR #90, the Kurt Geiger enquiry). The prompt forbids authenticity
// judgments; set LEAD_CLASSIFIER_SPAM=on to re-enable them.

export type EnquiryCategory = "lead" | "pitch" | "spam"

export interface LeadVerdict {
  category: EnquiryCategory
  reason: string
}

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
export const LEAD_CLASSIFIER_MODEL = process.env.LEAD_CLASSIFIER_MODEL ?? "anthropic/claude-haiku-4.5"
const TIMEOUT_MS = 10_000

/** Spam/fake detection is opt-in, see the file header. */
const SPAM_DETECTION = process.env.LEAD_CLASSIFIER_SPAM === "on"

const SPAM_RULE = `- "spam": fake or malicious submissions: lookalike domains, generated or mismatched names, phishing patterns (e.g. a famous brand "selecting agency partners"), gibberish.
`

export const LEAD_CLASSIFIER_PROMPT = `You screen contact-form submissions for Fruition Services, a consulting agency that sets up and runs monday.com, HubSpot, Atlassian, AI agents and workflow automation for client businesses. Decide which way the sale goes:

- "lead": the sender might buy from Fruition or wants Fruition's help: a project, implementation, consulting, training, licences, support, a quote, or a question about what Fruition offers. This includes existing clients, students, very small businesses, vague or one-line enquiries ("can someone help with my enquiry?"), and prospects who describe their own company, product or industry while asking for help. When unsure, choose "lead".
- "pitch": the sender wants Fruition to buy from them, work with them on their terms, or hire them. Examples: agencies, freelancers and contractors offering development, white-label or overflow work, SEO, marketing, ads, video, outbound or lead generation, data or contact lists, CRM data cleaning, content, link building, guest posts or paid blog placements, podcasts, banner or ad placements, award or magazine features with a fee, domain names for sale, apps or software looking for pilots, resellers or affiliates, partnership or referral offers, team events or wellness sessions, investors or family offices wanting to back, fund or "partner with" Fruition, brokers offering to buy or value the business, free audits or playbooks that lead to a sales call, and anyone asking for a job, contract or subcontract work.
${SPAM_DETECTION ? SPAM_RULE : ""}
Rules:
- Judge the sender's intent only, from what they wrote. A company name, job title or email domain on its own never makes a submission a pitch.
- Mentioning their own company does not make a prospect a pitch; offering their own company's services or products to Fruition does.
- Asking Fruition to provide, resell or source something (licences, seats, API access, accounts, training) is a lead, however unusual.
- A submission is a pitch only when the written message itself offers something to Fruition or asks Fruition for work. A booked meeting, a bare "Booking with: <name>" line, a form with no message, gibberish, test entries, placeholder text or an odd-looking address are not pitches: choose "lead".
${SPAM_DETECTION ? "" : `Do NOT judge whether a submission is genuine, fake, a scam or spam: an unfamiliar domain, a free email address, an odd name, or an unusually large budget is not your call.
`}
Reply with ONLY a JSON object, no prose: {"category":"lead" or "pitch"${SPAM_DETECTION ? ' or "spam"' : ""},"reason":"<one short sentence>"}`

const CATEGORIES: ReadonlySet<string> = new Set(["lead", "pitch", ...(SPAM_DETECTION ? ["spam"] : [])])

/**
 * Verdicts the previous prompt used, still mapped in case a model reaches for
 * them from habit: someone selling or job-seeking is a pitch, anything else a lead.
 */
const LEGACY: Record<string, EnquiryCategory> = { vendor_pitch: "pitch", job_application: "pitch", other: "lead" }

export interface ClassifyInput {
  name?: string
  email?: string
  company?: string
  source?: string
  fields?: Record<string, string>
}

export async function classifyLead(input: ClassifyInput): Promise<LeadVerdict> {
  const fallback: LeadVerdict = { category: "lead", reason: "Classifier unavailable, defaulted to lead" }
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    console.warn("[leadClassify] OPENROUTER_API_KEY missing, skipping classification")
    return fallback
  }

  const lines = [`Form: ${input.source ?? "unknown"}`, `Name: ${input.name ?? ""}`, `Email: ${input.email ?? ""}`]
  if (input.company) lines.push(`Company: ${input.company}`)
  for (const [k, v] of Object.entries(input.fields ?? {})) {
    if (v && String(v).trim()) lines.push(`${k}: ${v}`)
  }

  try {
    const r = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://fruitionservices.io",
        "X-Title": "Fruition Lead Classifier",
      },
      body: JSON.stringify({
        model: LEAD_CLASSIFIER_MODEL,
        max_tokens: 150,
        // Deterministic: the same submission must always sort the same way.
        temperature: 0,
        messages: [
          { role: "system", content: LEAD_CLASSIFIER_PROMPT },
          { role: "user", content: lines.join("\n").slice(0, 6000) },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const parsed = (await r.json()) as {
      choices?: { message?: { content?: string | null } }[]
      error?: { message?: string }
    }
    if (!r.ok || parsed.error) {
      console.warn(`[leadClassify] OpenRouter failed: ${parsed.error?.message ?? `HTTP ${r.status}`}`)
      return fallback
    }
    const content = (parsed.choices?.[0]?.message?.content ?? "").trim()
    // Models occasionally wrap JSON in code fences despite instructions.
    const json = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    const verdict = JSON.parse(json) as { category?: string; reason?: string }
    // The model can still reach for "spam" from its own priors; with detection
    // off that verdict is discarded and the submission goes through as a lead.
    if (!SPAM_DETECTION && verdict.category === "spam") {
      return { category: "lead", reason: "Spam detection off, routed as a lead for manual review" }
    }
    const category = LEGACY[verdict.category ?? ""] ?? verdict.category
    if (!category || !CATEGORIES.has(category)) return fallback
    return {
      category: category as EnquiryCategory,
      reason: (verdict.reason ?? "").slice(0, 255) || "No reason given",
    }
  } catch (err) {
    console.warn("[leadClassify] threw:", err instanceof Error ? err.message : String(err))
    return fallback
  }
}
