"use client"

import Image from "next/image"
import { usePathname } from "next/navigation"
import { NavIcon } from "@/components/common/icons/NavIcons"
import { pageProduct } from "@/lib/bookingProducts"
import BookingCallOptions from "@/components/BookingCallOptions"
import { FALLBACK_BOOKING_URL } from "@/lib/regionBooking"
import { zoneAbbr } from "@/lib/meetingTime"
import { isFreeMail, WORK_EMAIL_MESSAGE } from "@/lib/freeMail"
import { useEffect, useMemo, useRef, useState } from "react"
import type { ChangeEvent, CSSProperties, ReactNode } from "react"
import { useOfficeStrap } from "@/components/OfficeStrapProvider"
import { useSiteCopy } from "@/components/SiteCopyProvider"
import { useExperimentVariant } from "@/lib/experiments/useExperimentVariant"
import {
  BOOKING_SHORT_FORM_FLAG,
  exposeBookingShortForm,
  isBookingShortFormVariant,
} from "@/lib/experiments/bookingShortForm"

/**
 * Unified contact + booking section — dark brand band, big left copy, and a
 * white card on the right.
 *
 * BOOKING_MODE decides only what fills that card. Everything else — the band,
 * the left copy, the proof strap, the responsive rules — is identical either
 * way:
 *
 *   "consultant"  the custom picker: month grid + time column, three-step flow
 *                 (pick time → details → confirm) against the real calendar of
 *                 whoever covers the visitor's region
 *   "global"      Calendly's own inline widget on the shared account
 *
 * Both stay built and working; flipping the constant swaps the card back. The
 * picker below must not be deleted while "consultant" is still a mode.
 *
 * Availability comes from /api/scheduling/availability, which reads the shared
 * account's event type for the visitor's region (detected from Cloudflare's
 * cf-ipcountry, and correctable with the region switch above the grid). Slots
 * arrive as UTC instants; the visitor's timezone is auto-detected and
 * switchable, and all day grouping and time labels are derived client-side
 * with Intl.
 *
 * Details are captured by /api/scheduling/lead *before* the booking is
 * confirmed — that records the enquiry on the ILE board even if the visitor
 * never finishes — and the visitor then confirms on that regional booking page,
 * deep-linked to the slot they already chose with their details prefilled. The
 * card names the desk's country rather than a person: whoever covers that
 * region takes the call and owns the lead, and the meeting itself lands on the
 * shared calendar. Nothing in the flow can block a booking: every failure path
 * still lands them on a calendar.
 */

/** A bookable slot: UTC ISO start, and which consultant owns it. */
interface Slot {
  start: string
  /** Consultant.key — a region may pool several calendars. */
  host: string
}

/** Mirrors LeadRegion in @/lib/leadNotify — redeclared so this client
 *  component doesn't pull the server-only lead pipeline into the bundle. */
export type BookingRegion = "APAC" | "SEA" | "IND" | "NA" | "UK"

export type BookingMode = "global" | "consultant"

/**
 * What fills the booking card, site-wide. "global" while regional routing is
 * settled in Calendly — flip to "consultant" to bring the picker back.
 */
export const BOOKING_MODE: BookingMode = "consultant"

export interface BookingSectionProps {
  eyebrow?: string
  heading?: string
  sub?: string
  email?: string
  /** Overrides the CMS-driven office strap. Leave unset on real pages. */
  offices?: string
  proof?: string
  duration?: number
  askTeamSize?: boolean
  calendlyUrl?: string
  /** Defaults to BOOKING_MODE; pass it to override a single placement. */
  mode?: BookingMode
  /**
   * Pins the desk instead of detecting it, so one page can show every region
   * side by side. Only preview surfaces pass this; real placements leave it
   * unset so cf-ipcountry decides and the visitor can still correct it.
   */
  forceRegion?: BookingRegion
  /**
   * Heading level for `heading`. Every placement is a mid-page section, so it
   * defaults to h2; /contact-us opens with this band and passes "h1" so the
   * page keeps exactly one top-level heading. Copy is the caller's, unchanged.
   */
  headingAs?: "h1" | "h2"
}

/**
 * The zones the picker offers, by place name only. The short name (AEDT/AEST,
 * GMT/BST, EST/EDT, PST/PDT) is worked out for the date being booked by
 * `tzLabel`: a fixed "Sydney (AEST)" was wrong for half the year and showed
 * November slots under summer and winter names they were not in.
 */
const TZS: [string, string][] = [
  ["Australia/Sydney", "Sydney"],
  ["Asia/Singapore", "Singapore"],
  ["Asia/Kolkata", "India"],
  ["Europe/London", "London"],
  ["America/New_York", "New York"],
  ["America/Los_Angeles", "Los Angeles"],
]
/**
 * The platforms we implement — answers "What should we prepare for?".
 *
 * The mark makes the row scannable: people recognise the monday or HubSpot
 * logo faster than they read a word, and it disambiguates "Make" and "Claude",
 * which are ordinary words as well as products.
 *
 * Marks live in `public/images/home/logos`. Most are the Simple Icons set the
 * review badges use; ClickUp, Aircall and OpenAI are PNGs Edward supplied,
 * downscaled to 96px — the chip paints them at 15px, so the 505–800px
 * originals were ~144KB of detail nobody can see.
 *
 * OpenAI is the current (2025) bold blossom, rendered from `openai.svg` to a
 * 96px PNG like the others. Keep `openai.svg`: it is not an orphan,
 * HeroNetwork still builds its path from a slug and renders it larger.
 *
 * `logo` stays optional so "Other" — which is not a product — has no mark, and
 * so a future entry without one degrades to a plain chip rather than a broken
 * image.
 */
const PLATFORMS: { name: string; logo?: string }[] = [
  { name: "monday.com", logo: "/images/home/logos/monday.svg" },
  { name: "HubSpot", logo: "/images/home/logos/hubspot.svg" },
  { name: "ClickUp", logo: "/images/home/logos/clickup.png" },
  { name: "Make", logo: "/images/home/logos/make.svg" },
  { name: "n8n", logo: "/images/home/logos/n8n.svg" },
  { name: "Aircall", logo: "/images/home/logos/aircall.png" },
  { name: "Claude", logo: "/images/home/logos/claude.svg" },
  { name: "OpenAI", logo: "/images/home/logos/openai.png" },
  { name: "Other" },
]

/**
 * The desks a visitor can book, and what to call them. Detection is right most
 * of the time and wrong loudly: a US company browsing from a Sydney office got
 * offered the ANZ desk, and there was no way to say otherwise. Picking here
 * re-fetches availability against that region's event type, so the correction
 * lands on the calendar as well as the CRM.
 */
const REGION_LABELS: [BookingRegion, string][] = [
  ["APAC", "Australia & NZ"],
  ["SEA", "South-East Asia"],
  ["IND", "India & UAE"],
  ["UK", "UK & Europe"],
  ["NA", "US & Canada"],
]
const SIZES = ["1–10", "11–50", "51–200", "200+"]
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* ---------- helpers ---------- */
/** "Sydney (AEDT)": place name plus the zone's short name at `at`. */
function tzLabel(tz: string, at: Date): string {
  const hit = TZS.find((x) => x[0] === tz)
  const place = hit ? hit[1] : (tz.split("/").pop() ?? tz).replace(/_/g, " ")
  const abbr = zoneAbbr(at, tz)
  return abbr ? `${place} (${abbr})` : place
}
/** "YYYY-MM-DD" of a UTC instant in the given timezone. */
function dayFmt(tz: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
}
/** Slot label in the given timezone — 12h for the Americas, 24h elsewhere. */
function fmtTime(iso: string, tz: string): string {
  const h12 = /America/.test(tz)
  return new Date(iso).toLocaleTimeString(h12 ? "en-US" : "en-GB", {
    hour: "numeric", minute: "2-digit", timeZone: tz, hour12: h12,
  })
}
function partsOf(key: string): { y: number; m: number; d: number } {
  const [y, m, d] = key.split("-").map(Number)
  return { y, m, d }
}
const dayShort = (key: string): string => {
  const { y, m, d } = partsOf(key)
  const dt = new Date(y, m - 1, d)
  return `${DOW[(dt.getDay() + 6) % 7]} ${d} ${MON[m - 1]}`
}

/* ---------- atoms ---------- */
/* flex:none — the slot list is a scrolling flex column, so pills would
   otherwise shrink to their text height instead of scrolling. */
const pill = (sel: boolean, wide?: boolean): CSSProperties => ({
  display: "flex", alignItems: "center", justifyContent: "center", height: 38, flex: "none", padding: "0 16px",
  width: wide ? "100%" : undefined, borderRadius: 9999, fontFamily: "var(--font-sans)", fontSize: 14,
  fontWeight: 600, cursor: "pointer", border: `1px solid ${sel ? "transparent" : "var(--color-border)"}`,
  background: sel ? "var(--cta-blue)" : "#fff", color: sel ? "#fff" : "var(--text-dark)",
  boxShadow: sel ? "0 6px 18px -8px rgba(30,64,175,.5)" : "none", transition: "all .16s ease",
})
const chip = (sel: boolean): CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 7,
  height: 36, padding: "0 15px", borderRadius: 9999, fontFamily: "var(--font-sans)", fontSize: 13.5,
  fontWeight: 500, cursor: "pointer", border: `1px solid ${sel ? "var(--cta-blue)" : "var(--color-border)"}`,
  background: sel ? "var(--cta-blue-soft)" : "#fff", color: sel ? "var(--cta-blue)" : "var(--text-dark)",
  transition: "all .16s ease",
})
const cell = (sel: boolean, dis: boolean): CSSProperties => ({
  height: 40, borderRadius: 10, border: "1px solid transparent", fontFamily: "var(--font-sans)",
  fontSize: 13.5, fontWeight: 600, cursor: dis ? "default" : "pointer",
  background: sel ? "var(--cta-blue)" : dis ? "transparent" : "var(--cta-blue-soft)",
  color: sel ? "#fff" : dis ? "#c8c8d4" : "var(--text-dark)",
  boxShadow: sel ? "0 6px 18px -8px rgba(30,64,175,.5)" : "none", transition: "all .16s ease",
})
/* 30px is a comfortable desktop target and a poor thumb one; the mobile rule
   in the stylesheet below takes these to 40px, which is where a finger starts
   hitting the month it meant to. */
const navBtn = (dis: boolean): CSSProperties => ({
  width: 30, height: 30, borderRadius: 9999, border: "1px solid var(--color-border)", background: "#fff",
  color: dis ? "#c8c8d4" : "var(--text-dark)", padding: 0,
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  cursor: dis ? "default" : "pointer",
})

/* Stroked chevron for the month arrows, the back button and the two picker
   pills. Text glyphs (‹ ›) sat off-centre and rendered at different weights
   per font, and the native <select> arrow was a large OS-drawn caret that
   dwarfed the 12.5px label; one SVG keeps all of them the same size and
   optically centred. Colour follows `currentColor`. */
function Chevron({ dir, size = 14 }: { dir: "left" | "right" | "down"; size?: number }) {
  const d = dir === "left" ? "m15 6-6 6 6 6" : dir === "right" ? "m9 6 6 6-6 6" : "m6 9 6 6 6-6"
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ display: "block", flex: "none", pointerEvents: "none" }}>
      <path d={d} />
    </svg>
  )
}
/* Region and timezone pills. The <select> drops its native arrow
   (appearance:none, plus the .fr-booking-select rule for older WebKit) and the
   pill draws a Chevron after it, so both pills match and the caret is sized to
   the label rather than to the OS. */
const pickerPill: CSSProperties = {
  display: "flex", alignItems: "center", gap: 6, flex: "none", height: 34, padding: "0 12px",
  border: "1px solid var(--color-border)", borderRadius: 9999, background: "#fff", cursor: "pointer",
}
const pickerSelect: CSSProperties = {
  border: "none", background: "transparent", fontFamily: "var(--font-sans)", fontSize: 12.5, fontWeight: 500,
  color: "var(--color-text-secondary)", outline: "none", cursor: "pointer", height: 32, padding: 0,
  appearance: "none", WebkitAppearance: "none", MozAppearance: "none", textOverflow: "ellipsis",
}
const label: CSSProperties = { fontSize: 14, fontWeight: 500, color: "var(--text-dark)" }
const field: CSSProperties = {
  height: 48, padding: "0 16px", fontFamily: "var(--font-sans)", fontSize: 15, color: "var(--text-dark)",
  background: "#fff", border: "1px solid var(--color-border)", borderRadius: 10,
  outline: "none", transition: "border-color .16s ease, box-shadow .16s ease",
}

/* Pill CTA — blue gradient at rest, solid cta-blue-dark on hover; mirrors
   .cta-btn-primary so the card's button matches every other CTA on the site. */
const ctaStyle = (hover: boolean, disabled?: boolean): CSSProperties => ({
  display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: 53,
  padding: "0 28px", borderRadius: 9999, border: "1px solid transparent", fontFamily: "var(--font-sans)",
  fontSize: 16, fontWeight: 700, letterSpacing: ".32px", color: "#fff", cursor: disabled ? "not-allowed" : "pointer",
  opacity: disabled ? 0.5 : 1,
  backgroundImage: hover && !disabled ? "none" : "linear-gradient(to right, var(--cta-blue), var(--cta-blue-light))",
  backgroundColor: hover && !disabled ? "var(--cta-blue-dark)" : undefined,
  transition: "background-color .18s ease, background-image .18s ease",
})

/**
 * Which desk the visitor is being booked onto, as a country.
 *
 * The card used to show the consultant's photo, name and role. It shows the
 * region instead: the shared calendar hands the meeting to whoever covers that
 * desk, so naming one person promised something the round-robin doesn't always
 * keep, and the flag answers the question people actually ask first — is there
 * someone in my part of the world?
 *
 * One country per region, the office the desk is run out of: the region covers
 * more than that country (APAC includes New Zealand, IND includes the UAE),
 * which is why the region switch above still reads "Australia & NZ".
 */
const REGION_DESK: Record<BookingRegion, { country: string; flag: "AU" | "SG" | "IN" | "GB" | "US" }> = {
  APAC: { country: "Australia", flag: "AU" },
  SEA: { country: "Singapore", flag: "SG" },
  IND: { country: "India", flag: "IN" },
  UK: { country: "the United Kingdom", flag: "GB" },
  NA: { country: "the United States", flag: "US" },
}

/** A star as a path, so the flags below need no external assets. */
function star(cx: number, cy: number, r: number, points = 5, inner = 0.42): string {
  let d = ""
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner
    const a = -Math.PI / 2 + (i * Math.PI) / points
    d += `${i ? "L" : "M"}${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`
  }
  return `${d}Z`
}

/** Drawn once in a 60x30 box; both the UK flag and Australia's canton use it. */
const UNION_JACK = (
  <>
    <rect width={60} height={30} fill="#012169" />
    <path d="M0 0 60 30M60 0 0 30" stroke="#fff" strokeWidth={7} />
    <path d="M0 0 60 30M60 0 0 30" stroke="#C8102E" strokeWidth={3} />
    <path d="M30 0V30M0 15H60" stroke="#fff" strokeWidth={10} />
    <path d="M30 0V30M0 15H60" stroke="#C8102E" strokeWidth={6} />
  </>
)

/**
 * The five flags, each drawn to *cover* a 60x60 box so the circle crop loses
 * the outer edges rather than letterboxing them — the same framing every
 * circle-flag set uses. Nested <svg> elements clip to their own viewport,
 * which is what keeps Australia's Union Jack inside its canton.
 */
const FLAGS: Record<string, ReactNode> = {
  AU: (
    <>
      <rect x={-30} width={120} height={60} fill="#00247D" />
      <svg x={-30} y={0} width={60} height={30} viewBox="0 0 60 30">{UNION_JACK}</svg>
      <path d={star(0, 45, 8, 7)} fill="#fff" />
      <path d={star(48, 19, 3.6)} fill="#fff" />
      <path d={star(42, 35, 3.6)} fill="#fff" />
      <path d={star(52, 49, 3.2)} fill="#fff" />
      <path d={star(58, 31, 3.2)} fill="#fff" />
      <path d={star(49, 31, 1.9)} fill="#fff" />
    </>
  ),
  GB: <svg x={-30} y={0} width={120} height={60} viewBox="0 0 60 30">{UNION_JACK}</svg>,
  US: (
    <>
      <rect x={-27} width={114} height={60} fill="#fff" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={-27} y={i * 9.23} width={114} height={4.62} fill="#B22234" />
      ))}
      <rect x={-27} width={45.6} height={32.3} fill="#3C3B6E" />
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2, 3, 4].map((col) => (
          <path
            key={`${row}-${col}`}
            d={star(-23 + col * 9.5 + (row % 2 ? 4.75 : 0), 4 + row * 8, 1.9)}
            fill="#fff"
          />
        )),
      )}
    </>
  ),
  IN: (
    <>
      <rect x={-15} width={90} height={20} fill="#FF9933" />
      <rect x={-15} y={20} width={90} height={20} fill="#fff" />
      <rect x={-15} y={40} width={90} height={20} fill="#138808" />
      <circle cx={30} cy={30} r={8.6} fill="none" stroke="#000080" strokeWidth={1.3} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        return (
          <line
            key={i}
            x1={30 + 2.2 * Math.cos(a)} y1={30 + 2.2 * Math.sin(a)}
            x2={30 + 8.2 * Math.cos(a)} y2={30 + 8.2 * Math.sin(a)}
            stroke="#000080" strokeWidth={0.8}
          />
        )
      })}
      <circle cx={30} cy={30} r={1.8} fill="#000080" />
    </>
  ),
  SG: (
    <>
      <rect x={-15} width={90} height={30} fill="#EF3340" />
      <rect x={-15} y={30} width={90} height={30} fill="#fff" />
      {/* The crescent and stars sit a touch right of where the flag puts them:
          the hoist edge is off-crop, and on the true offset the crescent would
          be sliced by the circle. */}
      <circle cx={13} cy={16} r={10.5} fill="#fff" />
      <circle cx={18.6} cy={16} r={9} fill="#EF3340" />
      {[[32, 9], [25.3, 13.9], [38.7, 13.9], [27.9, 21.8], [36.1, 21.8]].map(([x, y]) => (
        <path key={`${x}-${y}`} d={star(x, y, 2.7)} fill="#fff" />
      ))}
    </>
  ),
}

/**
 * The desk's flag, circle-cropped into the 38px the consultant photo used to
 * fill. Drawn inline rather than as flag emoji, which don't render at all on
 * Windows — they degrade there to the two bare letters of the country code.
 *
 * Before the region resolves there is no flag to show, so it falls back to a
 * globe: a placeholder country would be a guess the visitor then has to spot
 * and correct.
 */
function RegionFlag({ region }: { region: BookingRegion | null }) {
  const flag = region ? FLAGS[REGION_DESK[region].flag] : null
  return (
    <span
      aria-hidden
      style={{
        width: 38, height: 38, borderRadius: "50%", flex: "none", overflow: "hidden",
        display: "flex", alignItems: "center", justifyContent: "center",
        background: flag ? "#fff" : "var(--color-brand-soft)",
        boxShadow: "inset 0 0 0 1px rgba(15,15,30,.12)",
      }}
    >
      {flag ? (
        <svg width={38} height={38} viewBox="0 0 60 60">{flag}</svg>
      ) : (
        <svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="var(--cta-blue)" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" /><path d="M2.5 12h19" />
          <path d="M12 2.5c2.5 2.6 3.8 6 3.8 9.5S14.5 18.9 12 21.5c-2.5-2.6-3.8-6-3.8-9.5S9.5 5.1 12 2.5Z" />
        </svg>
      )}
    </span>
  )
}

/**
 * The consultant's face in place of the region flag, on a fixed desk. Same
 * 38px circle as RegionFlag; initials when Sanity has no photo.
 */
function DeskAvatar({ name, photoUrl }: { name: string; photoUrl?: string | null }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()
  return (
    <span
      aria-hidden
      style={{
        width: 38, height: 38, borderRadius: "50%", flex: "none", overflow: "hidden",
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "var(--color-brand-soft)", color: "var(--cta-blue)", fontSize: 13, fontWeight: 600,
        boxShadow: "inset 0 0 0 1px rgba(15,15,30,.12)",
      }}
    >
      {photoUrl ? (
        <Image src={`${photoUrl}?w=96&h=96&fit=crop&auto=format`} alt="" width={38} height={38} unoptimized style={{ width: 38, height: 38, objectFit: "cover" }} />
      ) : initials}
    </span>
  )
}

function Cta({ children, disabled, onClick, type = "button" }: {
  children: ReactNode
  disabled?: boolean
  onClick?: () => void
  type?: "button" | "submit"
}) {
  const [hover, setHover] = useState(false)
  return (
    <button
      type={type} disabled={disabled} onClick={onClick} className="fr-booking-cta"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={ctaStyle(hover, disabled)}
    >
      {children}
    </button>
  )
}
function CtaLink({ children, href }: { children: ReactNode; href: string }) {
  const [hover, setHover] = useState(false)
  return (
    <a
      href={href} target="_blank" rel="noopener noreferrer" className="fr-booking-cta"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ ...ctaStyle(hover), width: undefined, display: "inline-flex", textDecoration: "none" }}
    >
      {children}
    </a>
  )
}
const ERROR_COLOR = "#e2445c"

/**
 * `error` shows whenever the field holds something invalid and isn't currently
 * focused — no "touched" tracking, because a value that fails validation was
 * necessarily typed. Suppressing it while focused avoids correcting someone
 * mid-word; showing it the moment they look away is what stops a rejected
 * email from looking like a form that simply refuses to submit.
 */
function Field({ label: l, name, type = "text", placeholder, value, onChange, error }: {
  label: string
  name: string
  type?: string
  placeholder?: string
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  error?: string
}) {
  const [focus, setFocus] = useState(false)
  const show = Boolean(error) && !focus
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label htmlFor={name} style={label}>{l}</label>
      <input
        id={name} name={name} type={type} placeholder={placeholder} value={value} onChange={onChange}
        aria-invalid={show || undefined}
        aria-describedby={show ? `${name}-error` : undefined}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={{
          ...field,
          borderColor: show ? ERROR_COLOR : focus ? "var(--cta-blue)" : "var(--color-border)",
          boxShadow: focus ? `0 0 0 3px ${show ? "rgba(226,68,92,.22)" : "color-mix(in srgb, var(--purple-light) 25%, transparent)"}` : "none",
        }}
      />
      {show && (
        <span id={`${name}-error`} role="alert" style={{ fontSize: 12.5, color: ERROR_COLOR }}>{error}</span>
      )}
    </div>
  )
}

/* ---------- the booking card ---------- */
interface BlankCell { blank: true; id: string }
interface DayCell { blank?: false; id: string; label: string; key: string; disabled: boolean }
type CalCell = BlankCell | DayCell

/** The account page every booking goes through. */
const CALENDLY_ACCOUNT = "https://calendly.com/global-calendar-fruitionservices"

declare global {
  interface Window {
    Calendly?: {
      initInlineWidget: (opts: { url: string; parentElement: HTMLElement }) => void
    }
  }
}
const CALENDLY_SCRIPT = "https://assets.calendly.com/assets/external/widget.js"

/**
 * Calendly's own inline widget, filling the section's white card.
 *
 * `calendlyUrl` reaches us from Sanity via `bookingHref`, which rewrites
 * Calendly links to the on-site anchor (/contact-us#book) so CTA buttons stay
 * on the site. That's right for a link and very wrong for an embed — feeding it
 * in made the page iframe itself — so anything that isn't an absolute
 * calendly.com URL falls back to the account page.
 */
export function CalendlyEmbed({ calendlyUrl, onScheduled }: { calendlyUrl?: string; onScheduled?: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const src = calendlyUrl && /^https?:\/\/([a-z0-9-]+\.)?calendly\.com\//i.test(calendlyUrl)
    ? calendlyUrl
    : CALENDLY_ACCOUNT

  /**
   * Calendly's embed posts `calendly.event_scheduled` when a booking completes.
   * This is how the lead reaches "Meeting Booked": the invitee.created webhook
   * is scoped to the shared account and never fires for a consultant's own
   * calendar, so without this the item would stay in New Leads.
   *
   * Kept in a ref so the listener is installed once and can't miss the event by
   * being torn down and re-added on a re-render.
   */
  const scheduledRef = useRef(onScheduled)
  // Synced in an effect, not during render — writing a ref while rendering is
  // unsafe under concurrent rendering, which is why the lint rule flags it.
  useEffect(() => { scheduledRef.current = onScheduled }, [onScheduled])
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // Origin check first — any page can post to us.
      if (e.origin !== "https://calendly.com") return
      const data = e.data as { event?: string } | null
      if (data?.event !== "calendly.event_scheduled") return
      scheduledRef.current?.()
      // The OpenAI Ads `appointment_scheduled` conversion (FRUIT-6) is sent once
      // per booking by BookingEventTracker in the root layout, not here: every
      // embed on a page installs this listener, so a page with two booking
      // sections would count one booking twice.
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  /**
   * Grow the host to the height Calendly reports for its current step, so the
   * whole booking flow shows instead of clipping inside a fixed box with its
   * own scrollbar. Only messages from this widget's own iframe count, and
   * anything below the CSS floor (or unparseable) is ignored.
   */
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== "https://calendly.com") return
      const host = hostRef.current
      const frame = host?.querySelector("iframe")
      if (!host || !frame || e.source !== frame.contentWindow) return
      const data = e.data as { event?: string; payload?: { height?: unknown } } | null
      if (data?.event !== "calendly.page_height") return
      const height = parseInt(String(data.payload?.height ?? ""), 10)
      if (!Number.isFinite(height) || height <= 0) return
      const floor = parseFloat(getComputedStyle(host).minHeight) || 0
      host.style.height = `${Math.max(height, floor)}px`
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  useEffect(() => {
    // hide_event_type_details drops Calendly's header block (logo, event name,
    // duration, host) so the calendar starts at the top of the card.
    const embedUrl = `${src}${src.includes("?") ? "&" : "?"}hide_gdpr_banner=1&hide_event_type_details=1&embed_type=Inline`
    const init = () => {
      if (!window.Calendly || !hostRef.current) return
      hostRef.current.innerHTML = ""
      window.Calendly.initInlineWidget({ url: embedUrl, parentElement: hostRef.current })
    }
    if (window.Calendly) {
      init()
      return
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CALENDLY_SCRIPT}"]`)
    if (existing) {
      existing.addEventListener("load", init)
      return () => existing.removeEventListener("load", init)
    }
    const script = document.createElement("script")
    script.src = CALENDLY_SCRIPT
    script.async = true
    script.addEventListener("load", init)
    document.body.appendChild(script)
    return () => script.removeEventListener("load", init)
  }, [src])

  return <div ref={hostRef} className="fr-calendly-host" />
}

export function BookingCard({ duration, askTeamSize, calendlyUrl, forceRegion, title, desk }: {
  /** Overrides the card title ("Discovery call"), e.g. "Marketing call" on a Version C page. */
  title?: string
  /**
   * A fixed desk (src/lib/bookingDesks.ts): always book with this one
   * consultant, whatever the visitor's region. Hides the region switch.
   */
  desk?: string
  duration: number
  askTeamSize: boolean
  calendlyUrl: string
  forceRegion?: BookingRegion
}) {
  const t = useSiteCopy()
  const [tz, setTz] = useState("Australia/Sydney")
  /**
   * The timezone we *detected*, kept apart from `tz` (which the visitor can
   * change). Only the detected one picks the region — switching the display
   * timezone to compare times must not reassign the lead to another desk.
   */
  const [detectedTz, setDetectedTz] = useState<string | null>(null)
  const [rawSlots, setRawSlots] = useState<Slot[] | null>(null)
  /**
   * The region the slots were fetched for, echoed back when booking.
   *
   * Both routes derive the region independently, but from different inputs —
   * /availability from the country header alone, /book from country *and* the
   * visitor's timezone. Wherever `cf-ipcountry` is absent those disagree (an
   * Asia/Singapore visitor gets APAC slots, then books against SEA), the slot
   * doesn't exist on that event type, and the booking silently falls back to
   * Calendly. Pinning it keeps both halves on one event type.
   */
  const [region, setRegion] = useState<BookingRegion | null>(null)
  /** Set when the visitor corrects the detected region — or pinned by a preview. */
  const [regionOverride, setRegionOverride] = useState<BookingRegion | null>(forceRegion ?? null)
  const [failed, setFailed] = useState(false)
  const [dayKey, setDayKey] = useState<string | null>(null)
  const [slot, setSlot] = useState<Slot | null>(null)
  // The moment the picker's zone names describe: the chosen slot, else the
  // chosen day, else today. Sydney is AEDT in November and AEST in June.
  const tzAt = slot ? new Date(slot.start) : dayKey ? new Date(`${dayKey}T12:00:00Z`) : new Date()
  // null = follow availability; a number = the visitor paged with ‹ ›
  const [monthOffsetOverride, setMonthOffsetOverride] = useState<number | null>(null)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [f, setF] = useState<Record<string, string>>({})
  /**
   * The page's own product (src/lib/bookingProducts.ts): picked from the start,
   * and given its own chip when it is not one of the stock PLATFORMS.
   */
  const pathname = usePathname()
  const product = pageProduct(pathname)
  const chips = useMemo<{ name: string; logo?: string; pageLogo?: boolean }[]>(
    () => !product || PLATFORMS.some((p) => p.name === product)
      ? PLATFORMS
      : [{ name: product, pageLogo: true }, ...PLATFORMS],
    [product],
  )
  /** Every platform picked — a project often spans several (monday plus Make, say). */
  const [platforms, setPlatforms] = useState<string[]>(() => product ? [product] : [])
  const [size, setSize] = useState("")
  const [showOptional, setShowOptional] = useState(false)
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [bookingUrl, setBookingUrl] = useState("")
  /** The region's shared booking page, used when live availability fails. */
  const [regionBookingUrl, setRegionBookingUrl] = useState("")
  /** On a fixed desk, the one consultant every slot belongs to. */
  const [deskHost, setDeskHost] = useState<{ name: string; photoUrl?: string | null } | null>(null)

  // A/B test `booking-short-form` (see lib/experiments/bookingShortForm.ts):
  // in the short arm the details step asks for name, email and company, and the
  // platform chips and message sit behind the optional-details toggle. Control
  // is the step as it was.
  const shortForm = useExperimentVariant(BOOKING_SHORT_FORM_FLAG, isBookingShortFormVariant) === "short"
  useEffect(() => {
    if (step === 2) exposeBookingShortForm()
  }, [step])

  /* auto-detect timezone once. Set in an effect, not a lazy initial state, so
     server and client render the same thing on first paint. */
  useEffect(() => {
    let detected = "Australia/Sydney"
    try { detected = Intl.DateTimeFormat().resolvedOptions().timeZone || detected } catch { /* keep default */ }
    setTz(detected)
    setDetectedTz(detected)
  }, [])

  /* fetch the whole availability horizon once — UTC slots, regrouped per
     timezone. Waits for detection so the server can fall back to the browser
     timezone wherever cf-ipcountry is missing. */
  useEffect(() => {
    if (!detectedTz) return
    let live = true
    const q = new URLSearchParams({ tz: detectedTz })
    if (desk) q.set("desk", desk)
    else if (regionOverride) q.set("region", regionOverride)
    fetch(`/api/scheduling/availability?${q}`)
      .then((r) => r.json())
      .then((d: {
        slots?: Slot[]; region?: BookingRegion; bookingUrl?: string; desk?: string
        consultants?: { name: string; photoUrl?: string | null }[]
      }) => {
        if (!live) return
        if (d.region) setRegion(d.region)
        if (d.desk && d.consultants?.[0]) setDeskHost(d.consultants[0])
        if (d.bookingUrl) setRegionBookingUrl(d.bookingUrl)
        if (d.slots && d.slots.length > 0) setRawSlots(d.slots)
        else setFailed(true)
      })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [detectedTz, regionOverride, desk])

  /* group slots by calendar day in the selected timezone */
  const slotsByDay = useMemo(() => {
    const map = new Map<string, Slot[]>()
    if (!rawSlots) return map
    const fmt = dayFmt(tz)
    for (const s of [...rawSlots].sort((a, b) => a.start.localeCompare(b.start))) {
      const key = fmt.format(new Date(s.start))
      const list = map.get(key)
      if (list) list.push(s)
      else map.set(key, [s])
    }
    return map
  }, [rawSlots, tz])
  const dayKeys = useMemo(() => [...slotsByDay.keys()].sort(), [slotsByDay])

  /* keep the selection sensible when slots load or the timezone changes */
  useEffect(() => {
    if (dayKeys.length === 0) return
    if (slot) {
      const k = dayFmt(tz).format(new Date(slot.start))
      if (k !== dayKey) setDayKey(k)
      return
    }
    if (!dayKey || !slotsByDay.has(dayKey)) setDayKey(dayKeys[0])
  }, [slotsByDay, dayKeys, dayKey, slot, tz])

  /** The desk the card is booking against: corrected by the visitor, pinned by
   *  a preview, or detected from cf-ipcountry — null until the fetch lands. */
  const activeRegion = regionOverride ?? region

  /** A slot belongs to the calendar it came from, so a desk change clears it. */
  function onRegionChange(next: BookingRegion) {
    if (next === (regionOverride ?? region)) return
    setRegionOverride(next)
    setRawSlots(null)
    setSlot(null)
    setDayKey(null)
    setMonthOffsetOverride(null)
    setFailed(false)
  }

  const onField = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  /**
   * What's still missing, in the order the fields appear. Naming it on the
   * button matters: every field can look filled while the email is quietly
   * rejected, and a blanket "fill in your details" then reads as a form that
   * simply won't submit.
   */
  const emailValue = (f.email ?? "").trim()
  // Personal mailboxes are refused by /api/scheduling/lead as well; saying so
  // here keeps the visitor on the form instead of a silent fallback.
  const emailError = !emailValue
    ? undefined
    : !EMAIL_RE.test(emailValue)
      ? "Enter a valid email, like you@company.com"
      : isFreeMail(emailValue)
        ? WORK_EMAIL_MESSAGE
        : undefined
  const missing = !f.name?.trim()
    ? "Add your name to continue"
    : !emailValue
      ? "Add your work email to continue"
      : emailError
        ? "Check your work email to continue"
        : !f.company?.trim()
          ? "Add your company to continue"
          : platforms.length === 0 && !shortForm
            ? "Pick what we should prepare for"
            : null
  const ready = missing === null

  /* month grid cells — a day is enabled only if it has ≥1 slot in this tz */
  const todayKey = useMemo(() => dayFmt(tz).format(new Date()), [tz])

  /**
   * Months from now to the first month that actually has a slot. Opening on
   * the current month shows an empty grid whenever the month is booked out —
   * e.g. on 31 July the next opening is 3 August, so the visitor would land on
   * a July grid with every date greyed and assume there is no availability.
   * Derived rather than set from an effect so paging with ‹ › still wins.
   */
  const firstAvailableOffset = useMemo(() => {
    if (dayKeys.length === 0) return 0
    const t = partsOf(todayKey)
    const first = partsOf(dayKeys[0])
    return Math.max(0, (first.y - t.y) * 12 + (first.m - t.m))
  }, [dayKeys, todayKey])
  const monthOffset = monthOffsetOverride ?? firstAvailableOffset
  const cells = useMemo<CalCell[]>(() => {
    const t = partsOf(todayKey)
    const base = new Date(t.y, t.m - 1 + monthOffset, 1)
    const y = base.getFullYear(), m = base.getMonth()
    const lead = (new Date(y, m, 1).getDay() + 6) % 7
    const last = new Date(y, m + 1, 0).getDate()
    const out: CalCell[] = Array.from({ length: lead }, (_, i) => ({ blank: true as const, id: `b${i}` }))
    for (let d = 1; d <= last; d++) {
      const k = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      out.push({ id: k, label: String(d), key: k, disabled: !slotsByDay.has(k) })
    }
    return out
  }, [monthOffset, todayKey, slotsByDay])

  const monthBase = useMemo(() => {
    const t = partsOf(todayKey)
    return new Date(t.y, t.m - 1 + monthOffset, 1)
  }, [todayKey, monthOffset])

  /**
   * Record the enquiry, then move to the confirm step. The lead lands on the
   * board here rather than after the booking, so someone who abandons on
   * Calendly is still a lead we know about — the invitee.created webhook later
   * promotes the ones who do finish.
   */
  async function onContinue() {
    if (!ready || !slot || sending) return
    setSending(true)
    setSubmitError("")
    // Mid-funnel signal for the booking A/B test: the details were valid and
    // sent on, before the visitor confirms on the calendar.
    try {
      window.posthog?.capture("booking_details_submitted", { page_path: window.location.pathname })
    } catch {
      // Analytics must never break the booking flow.
    }
    try {
      const r = await fetch("/api/scheduling/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          start: slot.start,
          host: slot.host,
          name: f.name ?? "",
          email: f.email ?? "",
          company: f.company ?? "",
          title: f.title ?? "",
          phone: f.phone ?? "",
          // In the picker's order, not click order, so the CRM reads consistently.
          services: chips.map((p) => p.name).filter((n) => platforms.includes(n)),
          notes: f.message ?? "",
          teamSize: size,
          timezone: tz,
          // Confirm against the same consultant the slots came from.
          ...(region ? { region } : {}),
          ...(desk ? { desk } : {}),
          // Attributes the lead to the page it was booked from.
          sourcePage: window.location.pathname,
          website: f.website ?? "",
        }),
      })
      const body = (await r.json().catch(() => ({}))) as { ok?: boolean; bookingUrl?: string }
      // A capture failure must not cost the booking — fall through to the
      // generic calendar rather than stranding them on the form.
      setBookingUrl(r.ok && body.ok && body.bookingUrl ? body.bookingUrl : calendlyUrl)
      setStep(3)
    } catch {
      setBookingUrl(calendlyUrl)
      setStep(3)
    } finally {
      setSending(false)
    }
  }

  /* ---- availability failed or empty: last-resort Calendly link ---- */
  if (failed) {
    return (
      <div style={{ fontFamily: "var(--font-sans)", color: "var(--text-dark)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 18, minHeight: 414, padding: 30 }}>
        <span style={{ fontSize: 15, lineHeight: 1.55, color: "var(--color-text-secondary)", maxWidth: 380 }}>
          Live availability couldn&rsquo;t load just now &mdash; pick your time on our booking calendar instead.
        </span>
        {/* The region's own page on the shared account — the same desk the
            picker was about to offer. Only if the region never resolved do we
            fall through to the site-wide link. */}
        <CtaLink href={regionBookingUrl || calendlyUrl}>{t("card-fallback-cta")}</CtaLink>
      </div>
    )
  }

  /* ---- loading ---- */
  if (rawSlots === null) {
    return (
      <div role="status" style={{ fontFamily: "var(--font-sans)", display: "flex", alignItems: "center", justifyContent: "center", minHeight: 414, padding: 30, fontSize: 15, color: "var(--color-text-secondary)" }}>
        {t("card-loading")}
      </div>
    )
  }

  /* ---- step 3: confirm on the consultant's own calendar ---- */
  if (step === 3 && slot && dayKey) {
    return (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "22px 30px 14px" }}>
          <button
            type="button" onClick={() => setStep(2)} aria-label="Back to your details"
            className="fr-booking-nav"
            style={{ ...navBtn(false), flex: "none" }}
          >
            <Chevron dir="left" />
          </button>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: 15, fontWeight: 600, letterSpacing: "-.01em", color: "var(--text-dark)" }}>
              Last step — confirm {dayShort(dayKey)} at {fmtTime(slot.start, tz)}
            </span>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: 12.5, color: "var(--color-text-secondary)" }}>
              {t("card-confirm-note")}
            </span>
          </div>
        </div>
        <CalendlyEmbed
          calendlyUrl={bookingUrl || calendlyUrl}
          onScheduled={() => {
            // Fire-and-forget: the booking already exists in Calendly, this
            // only advances our CRM copy. keepalive so it survives the visitor
            // navigating away the moment they see "You are scheduled".
            void fetch("/api/scheduling/booked", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              keepalive: true,
              body: JSON.stringify({
                email: f.email ?? "",
                start: slot.start,
                timezone: tz,
                ...(region ? { region } : {}),
                ...(desk ? { desk } : {}),
                host: slot.host,
              }),
            }).catch(() => { /* CRM status is best-effort; the meeting is booked either way */ })
          }}
        />
      </div>
    )
  }

  /* ---- step 2: details, slot pinned on top ---- */
  if (step === 2 && slot && dayKey) {
    const dd = partsOf(dayKey)
    // Asked up front in control: the one thing that most changes how the call
    // goes. In the short arm of `booking-short-form` both sit behind the toggle.
    const prepareBlock = (
      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        <span id="prepare-for" style={label}>{t("card-prepare")}</span>
        <div role="group" aria-labelledby="prepare-for" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {chips.map(({ name, logo, pageLogo }) => (
            <button
              key={name} type="button" aria-pressed={platforms.includes(name)}
              onClick={() => setPlatforms((prev) => prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name])}
              style={chip(platforms.includes(name))}
            >
              {logo && (
                // Decorative: the chip already names the product, so an alt
                // would just have a screen reader say it twice.
                <Image src={logo} alt="" aria-hidden width={16} height={16} unoptimized
                  style={{ width: 15, height: 15, objectFit: "contain", flex: "none" }} />
              )}
              {/* A page-only product uses the mark its nav link already draws. */}
              {pageLogo && <NavIcon href={pathname} className="h-[15px] w-[15px] flex-none" />}
              {name}
            </button>
          ))}
        </div>
      </div>
    )
    const messageBlock = (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label htmlFor="message" style={label}>{t("card-message")}</label>
        <textarea
          id="message" name="message" rows={3} value={f.message || ""} onChange={onField}
          placeholder="We run sales in spreadsheets and quotes in email…"
          style={{ ...field, height: "auto", padding: "12px 16px", resize: "vertical", lineHeight: 1.55 }}
        />
      </div>
    )
    return (
      <form
        onSubmit={(e) => { e.preventDefault(); onContinue() }}
        noValidate
        className="fr-booking-pad"
        // WebMCP tool attributes (see src/types/webmcp.d.ts).
        toolname="book_fruition_consultation"
        tooldescription="Book a free 30-minute consultation with a Fruition Services consultant at a chosen date and time. Requires the visitor's name, work email and, where asked, company and what they want to discuss. Confirmation lands on the consultant's calendar."
        style={{ fontFamily: "var(--font-sans)", color: "var(--text-dark)", display: "flex", flexDirection: "column", gap: 18, padding: 30 }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 13, padding: "13px 15px", borderRadius: 14, background: "var(--color-brand-soft)", border: "1px solid var(--border-ui)" }}>
          <div style={{ width: 40, height: 42, borderRadius: 10, background: "#fff", border: "1px solid var(--border-ui)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: "none" }}>
            <span style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: ".07em", color: "var(--cta-blue)" }}>{MON[dd.m - 1].toUpperCase()}</span>
            <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.1 }}>{dd.d}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1, minWidth: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-.01em" }}>
              {dayShort(dayKey)} · {fmtTime(slot.start, tz)}
            </span>
            <span style={{ fontSize: 12.5, color: "var(--color-text-secondary)" }}>{duration} min · Google Meet · {tzLabel(tz, new Date(slot.start))}</span>
          </div>
          <button type="button" onClick={() => setStep(1)} style={{ flex: "none", height: 32, padding: "0 14px", borderRadius: 9999, border: "1px solid var(--color-border)", background: "#fff", fontFamily: "var(--font-sans)", fontSize: 12.5, fontWeight: 600, color: "var(--cta-blue)", cursor: "pointer" }}>
            Change
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Field label={t("card-field-name")} name="name" placeholder="Alex Morgan" value={f.name || ""} onChange={onField} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <Field label={t("card-field-email")} name="email" type="email" placeholder="you@company.com" value={f.email || ""} onChange={onField} error={emailError} />
            <Field label={t("card-field-company")} name="company" placeholder="Acme Pty Ltd" value={f.company || ""} onChange={onField} />
          </div>
          {!shortForm && prepareBlock}
          {!shortForm && messageBlock}

          {/* Everything the call can proceed without. Title and phone are
              genuinely useful to the consultant but asking for them up front
              makes a booking form look like a qualification form. */}
          {showOptional && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 2 }}>
              {shortForm && prepareBlock}
              {shortForm && messageBlock}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <Field label="Title" name="title" placeholder="Head of Operations" value={f.title || ""} onChange={onField} />
                <Field label="Phone" name="phone" placeholder="+61 400 000 000" value={f.phone || ""} onChange={onField} />
              </div>
              {askTeamSize && (
                <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                  <span style={label}>How many people would use it?</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {SIZES.map((s) => (
                      <button key={s} type="button" onClick={() => setSize(s)} style={chip(s === size)}>{s} people</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <button type="button" onClick={() => setShowOptional((v) => !v)} style={{ alignSelf: "flex-start", background: "none", border: "none", padding: "2px 0", fontFamily: "var(--font-sans)", fontSize: 13, fontWeight: 600, color: "var(--cta-blue)", cursor: "pointer" }}>
            {showOptional
              ? "− Hide extra details"
              : shortForm ? "+ Add details (optional)"
              : askTeamSize ? "+ Add title, phone or team size (optional)" : "+ Add title or phone (optional)"}
          </button>
        </div>

        {/* Honeypot — must stay empty */}
        <input
          type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
          value={f.website || ""} onChange={onField}
          style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
        />

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {submitError && (
            <span role="alert" style={{ fontSize: 13, color: "#e2445c", textAlign: "center" }}>
              {submitError}{" "}
              <button
                type="button"
                onClick={() => { setStep(1); setSlot(null); setSubmitError("") }}
                style={{ background: "none", border: "none", padding: 0, fontFamily: "var(--font-sans)", fontSize: 13, fontWeight: 600, color: "var(--cta-blue)", cursor: "pointer", textDecoration: "underline" }}
              >
                Pick another time
              </button>
            </span>
          )}
          <Cta type="submit" disabled={!ready || sending}>
            {sending ? "One moment…" : (missing ?? t("card-continue"))}
          </Cta>
          <span style={{ fontSize: 12, color: "var(--color-text-secondary)", textAlign: "center" }}>
            {t("card-privacy")}
          </span>
        </div>
      </form>
    )
  }

  /* ---- step 1: pick a time ---- */
  const daySlots = dayKey ? slotsByDay.get(dayKey) ?? [] : []
  return (
    <div className="fr-booking-pad" style={{ fontFamily: "var(--font-sans)", color: "var(--text-dark)", display: "flex", flexDirection: "column", gap: 20, padding: 30 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11, flex: "1 1 240px", minWidth: 0 }}>
          {deskHost ? <DeskAvatar name={deskHost.name} photoUrl={deskHost.photoUrl} /> : <RegionFlag region={activeRegion} />}
          {/* minWidth:0 + ellipsis so the longest desk ("the United Kingdom")
              truncates instead of wrapping the timezone picker onto its own
              line. */}
          <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-.01em" }}>{title || t("card-title")} · {duration} min</span>
            <span style={{ fontSize: 12.5, color: "var(--color-text-secondary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {deskHost
                ? `with ${deskHost.name}`
                : activeRegion
                  ? `with a consultant in ${REGION_DESK[activeRegion].country}`
                  : t("card-desk-fallback")}
            </span>
          </div>
        </div>
        {/* On a phone these two pills are wider than the card, and `flex:none`
            meant the timezone one was simply clipped by the card's overflow.
            The mobile rule below lets each take half the row and shrink. */}
        <div className="fr-booking-pickers" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flex: "none" }}>
        {/* A fixed desk books the same person from anywhere: no region to pick. */}
        {!desk && (
        <label className="fr-booking-picker" style={pickerPill}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M2.5 12h19" /><path d="M12 2.5c2.5 2.6 3.8 6 3.8 9.5S14.5 18.9 12 21.5c-2.5-2.6-3.8-6-3.8-9.5S9.5 5.1 12 2.5Z" /></svg>
          <select
            value={activeRegion ?? ""}
            onChange={(e) => onRegionChange(e.target.value as BookingRegion)}
            aria-label="Which region are you in?"
            className="fr-booking-select" style={pickerSelect}
          >
            {activeRegion == null && <option value="">Region</option>}
            {REGION_LABELS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <span style={{ color: "var(--color-text-secondary)", marginLeft: -2 }}><Chevron dir="down" size={13} /></span>
        </label>
        )}
        <label className="fr-booking-picker" style={pickerPill}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5l3 2" /></svg>
          <select value={tz} onChange={(e) => setTz(e.target.value)} className="fr-booking-select" style={pickerSelect}>
            {(TZS.some((x) => x[0] === tz) ? TZS : ([[tz, ""], ...TZS] as [string, string][])).map(([v]) => (
              <option key={v} value={v}>{tzLabel(v, tzAt)}{TZS.some((x) => x[0] === v) ? "" : " · detected"}</option>
            ))}
          </select>
          <span style={{ color: "var(--color-text-secondary)", marginLeft: -2 }}><Chevron dir="down" size={13} /></span>
        </label>
        </div>
      </div>

      <div className="fr-booking-card-grid" style={{ display: "grid", gridTemplateColumns: "1.25fr .75fr", gap: 20, alignItems: "start" }}>
        {/* month grid */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-.01em" }}>
              {MONTH_FULL[monthBase.getMonth()]} {monthBase.getFullYear()}
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" disabled={monthOffset <= firstAvailableOffset} onClick={() => setMonthOffsetOverride(Math.max(firstAvailableOffset, monthOffset - 1))} className="fr-booking-nav" style={navBtn(monthOffset <= firstAvailableOffset)} aria-label="Previous month"><Chevron dir="left" /></button>
              <button type="button" onClick={() => setMonthOffsetOverride(monthOffset + 1)} className="fr-booking-nav" style={navBtn(false)} aria-label="Next month"><Chevron dir="right" /></button>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 5 }}>
            {["M", "T", "W", "T", "F", "S", "S"].map((w, i) => (
              <span key={i} style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: ".06em", color: "var(--color-text-secondary)", textAlign: "center" }}>{w}</span>
            ))}
            {cells.map((c) =>
              c.blank
                ? <span key={c.id} className="fr-booking-day" style={{ height: 40 }} />
                : <button key={c.id} type="button" className="fr-booking-day" disabled={c.disabled} onClick={() => { setDayKey(c.key); setSlot(null) }} style={cell(c.key === dayKey, c.disabled)}>{c.label}</button>
            )}
          </div>
        </div>

        {/* time column — scrolls vertically, never wraps sideways */}
        <div className="fr-booking-times" style={{ display: "flex", flexDirection: "column", gap: 9, paddingLeft: 20, borderLeft: "1px solid var(--border-ui)", minHeight: 230, maxHeight: 318 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--color-text-secondary)", flex: "none" }}>
            {dayKey ? (() => { const dd = partsOf(dayKey); const dt = new Date(dd.y, dd.m - 1, dd.d); return `${DOW[(dt.getDay() + 6) % 7]} ${dd.d} ${MONTH_FULL[dd.m - 1]}` })() : t("card-pick-day")}
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: 7, overflowY: "auto", paddingRight: 4, marginRight: -4 }}>
            {daySlots.map((s) => (
              <button key={s.start} type="button" onClick={() => setSlot(s)} style={pill(s.start === slot?.start, true)}>{fmtTime(s.start, tz)}</button>
            ))}
            {daySlots.length === 0 && (
              <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{t("card-no-slots")}</span>
            )}
          </div>
        </div>
      </div>


      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Cta disabled={slot == null} onClick={() => { if (slot != null) { setSubmitError(""); setStep(2) } }}>
          {slot == null || !dayKey ? t("card-pick-cta") : `Continue · ${dayShort(dayKey)} at ${fmtTime(slot.start, tz)}`}
        </Cta>
        <span style={{ fontSize: 12, color: "var(--color-text-secondary)", textAlign: "center" }}>
          {t("card-live-note")}
        </span>
      </div>
    </div>
  )
}

/* ---------- the section ---------- */
export default function BookingSection({
  eyebrow,
  heading,
  sub,
  email = "contact@fruitionservices.io",
  offices,
  proof,
  duration = 30,
  askTeamSize = true,
  calendlyUrl = FALLBACK_BOOKING_URL,
  mode = BOOKING_MODE,
  forceRegion,
  headingAs: Heading = "h2",
}: BookingSectionProps) {
  // The office strap follows the CMS office list (see OfficeStrapProvider) so
  // adding or renaming an office is a single edit in Sanity.
  const officeStrapText = useOfficeStrap()
  // Unset band copy reads the `booking-*` shared slots (src/lib/siteCopy.ts).
  const t = useSiteCopy()
  return (
    <section id="book" className="fr-booking-section" style={{ position: "relative", scrollMarginTop: 90, background: "var(--surface)", padding: "84px 0", overflow: "hidden" }}>
      {/* Three grid items, not two: on a phone the calendar slots between the
          heading and the supporting copy, so someone who came here to book
          reaches the first open slot without scrolling past the pitch. The
          placement lives in the stylesheet below — desktop puts head and body
          back in one column with the card alongside. */}
      <div style={{ position: "relative", alignItems: "start" }} className="fr-booking-grid site-container">
        <div className="fr-booking-head">
          <span style={{ display: "block", fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--purple-primary)" }}>{eyebrow ?? t("booking-eyebrow")}</span>
          <Heading style={{ fontSize: 52, fontWeight: 600, lineHeight: 1.12, letterSpacing: "-.02em", color: "var(--text-body)", margin: "16px 0 0", textWrap: "pretty" }}>{heading ?? t("booking-heading")}</Heading>
        </div>

        <div className="fr-booking-body">
          <p style={{ fontSize: 18, lineHeight: 1.6, color: "var(--color-text-secondary)", margin: 0, maxWidth: 460, textWrap: "pretty" }}>{sub ?? t("booking-sub")}</p>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 38 }}>
            <a href={`mailto:${email}`} style={{ display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "var(--text-body)", fontSize: 15, fontWeight: 500 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--purple-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m2 7 10 6 10-6" /></svg>
              {email}
            </a>
            <span style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--text-body)", fontSize: 15, fontWeight: 500 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--purple-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z" /></svg>
              {offices ?? officeStrapText}
            </span>
          </div>

          <BookingCallOptions tone="light" />

          <div style={{ height: 1, background: "var(--color-border)", margin: "32px 0 20px", maxWidth: 460 }} />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ display: "flex", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#00ca72" }} />
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#fdab3d" }} />
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#e2445c" }} />
            </span>
            <span style={{ fontSize: 13, color: "var(--color-text-secondary)", letterSpacing: ".01em" }}>{proof ?? t("booking-proof")}</span>
          </div>
        </div>

        {/* No padding here — each step sets its own, because the Calendly
            step is flush to the card edge while the picker and form are inset.
            overflow:hidden keeps the flush iframe inside the rounded corners. */}
        <div className="fr-booking-card" style={{ background: "var(--surface)", border: "1px solid var(--color-border)", borderRadius: 24, boxShadow: "var(--shadow-form)", overflow: "hidden", minHeight: 474 }}>
          {mode === "consultant" ? (
            <BookingCard duration={duration} askTeamSize={askTeamSize} calendlyUrl={calendlyUrl} forceRegion={forceRegion} />
          ) : (
            // No onScheduled: nothing was captured up front, so there is no lead
            // to promote — the shared account's invitee.created webhook records
            // the booking instead.
            <CalendlyEmbed calendlyUrl={calendlyUrl} />
          )}
        </div>
      </div>

      {/* Layout: one column with the card between heading and copy by default,
          two columns with the card alongside from 961px up. */}
      <style>{`
        .fr-booking-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 28px;
        }
        .fr-booking-head { order: 1; }
        .fr-booking-card { order: 2; }
        .fr-booking-body { order: 3; }
        /* Calendly embed: full width and a usable 700px floor until the
           widget measures itself; after that the JS sets the height Calendly
           reports. The iframe is height:100%, so the host needs a real height. */
        .fr-calendly-host { width: 100%; height: 700px; min-height: 700px; }
        .fr-calendly-host iframe { display: block; width: 100%; height: 100%; }

        @media (max-width: 960px) {
          .fr-booking-section { padding: 64px 0 !important; }
          .fr-booking-grid h2 { font-size: 34px !important; }
        }
        @media (min-width: 961px) {
          .fr-booking-grid {
            grid-template-columns: 1fr 1fr;
            /* auto 1fr, not auto auto: the card spans both rows and is much
               taller than the copy, and a pair of auto rows would share that
               excess out — pushing the sub-heading a screen away from the
               heading. The 1fr row absorbs all of it instead. */
            grid-template-rows: auto 1fr;
            column-gap: 80px;
            row-gap: 18px;
          }
          .fr-booking-head { grid-column: 1; grid-row: 1; }
          .fr-booking-body { grid-column: 1; grid-row: 2; }
          .fr-booking-card { grid-column: 2; grid-row: 1 / span 2; }
        }
        .fr-booking-select { -webkit-appearance: none; appearance: none; }
        .fr-booking-select::-ms-expand { display: none; }
        .fr-booking-picker:focus-within { border-color: var(--cta-blue) !important; }
        @media (max-width: 767px) {
          .fr-booking-nav { width: 40px !important; height: 40px !important; }
          .fr-booking-day { height: 44px !important; }
        }
        @media (max-width: 560px) {
          .fr-booking-pad { padding: 20px !important; }
          .fr-booking-card-grid { grid-template-columns: 1fr !important; }
          .fr-booking-pickers { width: 100%; gap: 8px; }
          .fr-booking-picker { flex: 1 1 0 !important; min-width: 0; }
          .fr-booking-picker select { min-width: 0; width: 100%; }
          .fr-booking-times {
            padding-left: 0 !important;
            border-left: none !important;
            border-top: 1px solid var(--border-ui);
            padding-top: 14px;
            min-height: 0 !important;
          }
        }
      `}</style>
    </section>
  )
}
