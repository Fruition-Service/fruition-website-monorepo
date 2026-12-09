import Link from "next/link"
import { bookingHref } from "@/lib/bookingLink"

/**
 * Slim, quiet CTA high in a blog post's reading column (monday 2933588514),
 * modelled on the single-line prompt in monday.com's own blog. The full audit
 * band further down stays as it is.
 */
export default function BlogSlimCta() {
  return (
    <aside className="slim-cta" data-sec="slim-cta" aria-label="Talk to Fruition">
      <p>Planning a monday.com project? Talk to a Fruition expert.</p>
      <Link href={bookingHref(null)}>
        Book a call <span aria-hidden="true">&rarr;</span>
      </Link>
    </aside>
  )
}
