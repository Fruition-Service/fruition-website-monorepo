/**
 * Free and personal mailbox domains. Every website enquiry form asks for a
 * work email, so /api/leads, /api/contact and /api/scheduling/lead reject
 * these, and the forms check the same list before submit so the visitor sees
 * the message inline. Lowercase, exact domain match. The ad landing pages'
 * inline form script embeds this list as is.
 */
export const FREE_MAIL_DOMAINS: readonly string[] = [
  "gmail.com", "googlemail.com",
  "outlook.com", "outlook.co.uk", "hotmail.com", "hotmail.co.uk", "hotmail.com.au", "live.com", "live.co.uk", "live.com.au", "msn.com",
  "yahoo.com", "yahoo.co.uk", "yahoo.com.au", "yahoo.com.sg", "yahoo.co.in", "ymail.com", "rocketmail.com",
  "icloud.com", "me.com", "mac.com",
  "aol.com", "proton.me", "protonmail.com", "protonmail.ch", "pm.me", "gmx.com", "gmx.net", "gmx.de", "web.de", "mail.com", "zoho.com", "zohomail.com", "yandex.com", "yandex.ru", "ya.ru", "tutanota.com", "tuta.io", "fastmail.com", "hey.com",
  "mail.ru", "bk.ru", "inbox.ru", "list.ru", "rambler.ru",
  "qq.com", "foxmail.com", "163.com", "126.com", "yeah.net", "sina.com", "sohu.com", "139.com", "aliyun.com",
  "naver.com", "daum.net", "hanmail.net", "rediffmail.com",
  "bigpond.com", "bigpond.net.au", "optusnet.com.au", "btinternet.com", "sky.com", "virginmedia.com", "comcast.net", "verizon.net", "att.net", "singnet.com.sg",
  "yopmail.com", "mailinator.com", "guerrillamail.com", "temp-mail.org", "10minutemail.com",
]

const FREE = new Set(FREE_MAIL_DOMAINS)

/**
 * Big providers run the same free mailbox under many country domains
 * (hotmail.fr, yahoo.co.jp, outlook.de). Any of these names followed by a
 * plain or country suffix counts too, so the list above need not hold them all.
 */
const FREE_PROVIDER_ANY_SUFFIX = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|aol|gmx|yandex|protonmail|rediffmail)\.(com|net|org|co|[a-z]{2})(\.[a-z]{2})?$/

/** True when the address is on a free or personal mailbox domain. */
export function isFreeMail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] ?? ""
  return FREE.has(domain) || FREE_PROVIDER_ANY_SUFFIX.test(domain)
}

export const WORK_EMAIL_MESSAGE = "Please use your work email address."
