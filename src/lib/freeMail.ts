/**
 * Free and personal mailbox domains. The Google Ads landing pages ask for a
 * work email, so /api/leads rejects these for `adwords-lp-*` sources and the
 * pages' form script blocks them before submit. Lowercase, exact domain match.
 */
export const FREE_MAIL_DOMAINS: readonly string[] = [
  "gmail.com", "googlemail.com",
  "outlook.com", "outlook.co.uk", "hotmail.com", "hotmail.co.uk", "hotmail.com.au", "live.com", "live.co.uk", "live.com.au", "msn.com",
  "yahoo.com", "yahoo.co.uk", "yahoo.com.au", "yahoo.com.sg", "yahoo.co.in", "ymail.com", "rocketmail.com",
  "icloud.com", "me.com", "mac.com",
  "aol.com", "proton.me", "protonmail.com", "pm.me", "gmx.com", "gmx.net", "mail.com", "zoho.com", "yandex.com", "tutanota.com",
  "qq.com", "163.com", "126.com",
  "bigpond.com", "bigpond.net.au", "optusnet.com.au", "btinternet.com", "sky.com", "virginmedia.com", "comcast.net", "verizon.net", "att.net", "singnet.com.sg",
]

const FREE = new Set(FREE_MAIL_DOMAINS)

/** True when the address is on a free or personal mailbox domain. */
export function isFreeMail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] ?? ""
  return FREE.has(domain)
}

export const WORK_EMAIL_MESSAGE = "Please use your work email address."
