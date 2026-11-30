import type {
  ServiceAudience,
  ServiceKind,
  ServicePricing,
  ServiceRequestStatus,
  ServiceStatus,
} from "@/lib/db/schema"

/** Shared by the server (validation) and the console (forms and labels). */
export const SERVICE_TITLE_MAX = 60
export const SERVICE_SUMMARY_MAX = 140
export const SERVICE_DETAILS_MAX = 2000
export const REQUEST_MESSAGE_MAX = 1000
export const REQUEST_REPLY_MAX = 500
export const LINKS_MAX = 100
export const LINK_TITLE_MAX = 80
export const LINK_NOTE_MAX = 120
export const PRICING_RATES_MAX = 8
export const PRICING_LABEL_MAX = 40
export const PRICING_UNIT_MAX = 20
/** ₱1,000.00 in centavos, the most one unit may cost. */
export const PRICE_MAX = 100_000

/** Centavos as pesos: "₱3" or "₱2.50". */
export function peso(centavos: number) {
  const value = centavos / 100
  return `₱${Number.isInteger(value) ? value : value.toFixed(2)}`
}

/** Short pitch for lists, e.g. "₱1 off / page", or null when nothing is discounted. */
export function discountLabel(pricing: ServicePricing | null) {
  const discounts = pricing?.rates.map((r) => r.discount) ?? []
  const best = Math.max(0, ...discounts)
  if (!pricing || best === 0) return null
  const same = discounts.every((d) => d === best)
  return `${same ? "" : "Up to "}${peso(best)} off / ${pricing.unit}`
}

/** The app draws these; keep in sync with cics-membership-app's service-icon.tsx. */
export const SERVICE_ICONS = [
  "spark",
  "print",
  "book",
  "calendar",
  "tag",
  "tool",
  "chat",
  "link",
] as const

export type ServiceIcon = (typeof SERVICE_ICONS)[number]

export const iconLabels: Record<ServiceIcon, string> = {
  spark: "Spark (general)",
  print: "Printer",
  book: "Book",
  calendar: "Calendar",
  tag: "Tag (perks)",
  tool: "Wrench (equipment)",
  chat: "Chat",
  link: "Link",
}

export const kindLabels: Record<ServiceKind, string> = {
  perk: "Perk",
  info: "Info",
  link: "Link",
  request: "Request desk",
  print: "Print desk",
}

export const kindHints: Record<ServiceKind, string> = {
  perk: "A benefit students claim with their digital ID, e.g. ₱1 off printing. Shown on the app's ID tab.",
  info: "Details and resources, e.g. Capstone Overviews with a list of Drive links.",
  link: "Opens a page, e.g. a Google Drive folder or a form.",
  request: "Students send the council a request and get your reply in their inbox.",
  print: "Students upload a PDF or image to print. The price list sets the total; active members get the discount. Jobs land on Print jobs.",
}

export const audienceLabels: Record<ServiceAudience, string> = {
  everyone: "Every student",
  members: "Active members only",
}

export const statusLabels: Record<ServiceStatus, string> = {
  live: "Live",
  paused: "Paused",
  hidden: "Hidden",
}

export const statusHints: Record<ServiceStatus, string> = {
  live: "Listed in the app and usable.",
  paused: "Listed in the app but switched off.",
  hidden: "Not in the app. Use it for drafts.",
}

export const requestStatusLabels: Record<ServiceRequestStatus, string> = {
  open: "Open",
  done: "Done",
  declined: "Declined",
}
