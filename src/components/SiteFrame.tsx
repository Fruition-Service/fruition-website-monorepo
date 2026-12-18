"use client"

import { usePathname } from "next/navigation"
import Breadcrumbs from "./Breadcrumbs"
import AskFruitLauncher from "./AskFruitLauncher"
import { StickyCtaProvider } from "./sections/StickyCtaContext"
import type { StickyCtaValue } from "./sections/StickyCtaContext"

/**
 * Wraps the marketing site chrome. The internal portal (/internal) renders its
 * own shell (shadcn sidebar), so we hide the external nav, footer, cookie
 * banner — and the marketing <main> wrapper — on those routes.
 *
 * The floating bottom sticky CTA banner (<SiteStickyCta>) is switched off
 * site-wide (18 Dec 2026): PostHog showed 43 clicks vs 462 dismissals in 60
 * days and it hid screen space. The component is kept; render it here again
 * to bring it back.
 *
 * The Implementation Calculator launcher is rendered here for the same reason, and inside the
 * same provider: it reads the sticky CTA bar's measured height from there so
 * the two floating elements never overlap.
 *
 * Google's preferred-source button lives in the footer, under the booking CTA
 * (see Footer.tsx), so it is no longer repeated above the footer on each page.
 */

/**
 * Full-screen app surfaces that render their own header: the portal and the
 * The Implementation Calculator workspace (which also serves printable briefs). The marketing
 * /ask-fruit page keeps the normal chrome.
 */
const CHROMELESS_PREFIXES = ["/internal", "/ask-fruit/workspace"]

export default function SiteFrame({
  header,
  footer,
  cookie,
  children,
}: {
  header: React.ReactNode
  footer: React.ReactNode
  cookie: React.ReactNode
  stickyCtaHeading?: string
  stickyCtaDefaults: StickyCtaValue
  children: React.ReactNode
}) {
  const pathname = usePathname()

  if (CHROMELESS_PREFIXES.some((p) => pathname === p || pathname?.startsWith(`${p}/`))) {
    return <>{children}</>
  }

  return (
    <StickyCtaProvider>
      {header}
      <Breadcrumbs />
      <main>{children}</main>
      {footer}
      {cookie}
      <AskFruitLauncher />
    </StickyCtaProvider>
  )
}
