/**
 * Work-email filter for the rebuilt ad landing pages (monday 2937599978).
 * Free and personal mailbox domains are refused on those forms; the same list
 * runs in the browser (landingPage.ts) and on /api/leads.
 */
export const FREE_EMAIL_DOMAINS: readonly string[] = [
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "yahoo.com.au", "yahoo.ca", "yahoo.fr", "yahoo.de", "yahoo.in",
  "ymail.com", "rocketmail.com", "hotmail.com", "hotmail.co.uk", "hotmail.com.au", "hotmail.fr", "outlook.com", "outlook.com.au",
  "live.com", "live.co.uk", "live.com.au", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "aol.co.uk", "proton.me",
  "protonmail.com", "pm.me", "gmx.com", "gmx.net", "gmx.de", "mail.com", "zoho.com", "yandex.com", "yandex.ru", "mail.ru",
  "qq.com", "163.com", "126.com", "sina.com", "fastmail.com", "hey.com", "tutanota.com", "tuta.io", "btinternet.com",
  "sky.com", "virginmedia.com", "bigpond.com", "optusnet.com.au", "comcast.net", "verizon.net", "att.net", "sbcglobal.net",
  "cox.net", "web.de", "orange.fr", "free.fr", "inbox.com", "rediffmail.com",
]

export const WORK_EMAIL_MESSAGE = "Please use your work email address, not a personal one (Gmail, Yahoo, Hotmail and similar)."

/** Ad pages whose form must carry a work email (server side of the browser check). */
export const WORK_EMAIL_SOURCES: ReadonlySet<string> = new Set(
  ["us", "uk", "au"].flatMap((r) => ["monday-partner", "monday-training"].map((p) => `adwords-lp-${r}-${p}`)),
)

export function isFreeEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? ""
  return FREE_EMAIL_DOMAINS.includes(domain)
}
