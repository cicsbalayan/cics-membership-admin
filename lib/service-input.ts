import { z } from "zod"

import {
  LINKS_MAX,
  LINK_NOTE_MAX,
  LINK_TITLE_MAX,
  PRICE_MAX,
  PRICING_LABEL_MAX,
  PRICING_RATES_MAX,
  PRICING_UNIT_MAX,
  REQUEST_MESSAGE_MAX,
  SERVICE_DETAILS_MAX,
  SERVICE_ICONS,
  SERVICE_SUMMARY_MAX,
  SERVICE_TITLE_MAX,
} from "@/lib/service-info"

/*
 * Validation for what the console saves and what students send. Kept apart
 * from lib/services.ts (server-only) so scripts can use it too.
 */

const centavos = z.number().int().max(PRICE_MAX, "Keep each price at ₱1,000 or less.")

const rateInput = z
  .object({
    label: z.string().trim().min(1, "Name each price, e.g. Black & white.").max(PRICING_LABEL_MAX),
    price: centavos.min(1, "Set the regular price."),
    discount: centavos.min(0, "Use 0 or more for the discount."),
  })
  .refine((r) => r.discount <= r.price, {
    message: "The discount can't be more than the price.",
    path: ["discount"],
  })

/** Prices arrive in centavos so ₱0.50 discounts stay exact. */
export const pricingInput = z.object({
  unit: z.string().trim().min(1, "Say what each price is for, e.g. page.").max(PRICING_UNIT_MAX),
  rates: z.array(rateInput).min(1, "Add at least one price.").max(PRICING_RATES_MAX),
})

function isWebLink(url: string) {
  try {
    return ["https:", "http:"].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

const linkInput = z.object({
  title: z.string().trim().min(1, "Give each link a title.").max(LINK_TITLE_MAX),
  note: z.string().trim().max(LINK_NOTE_MAX).default(""),
  url: z.string().trim().max(500).refine(isWebLink, "Add the full link, starting with https://."),
})

/** An empty list is stored as null, the same as no list. */
export const linksInput = z
  .array(linkInput)
  .max(LINKS_MAX, `Keep it to ${LINKS_MAX} links.`)
  .nullable()
  .default(null)
  .transform((l) => (l && l.length > 0 ? l : null))

/** What an admin saves from the console. */
export const serviceInput = z
  .object({
    title: z.string().trim().min(3, "Add a title.").max(SERVICE_TITLE_MAX),
    summary: z.string().trim().min(3, "Add a one-line summary.").max(SERVICE_SUMMARY_MAX),
    details: z.string().trim().max(SERVICE_DETAILS_MAX).default(""),
    icon: z.enum(SERVICE_ICONS),
    kind: z.enum(["perk", "info", "link", "request", "print"]),
    url: z.string().trim().max(500).default(""),
    pricing: pricingInput.nullable().default(null),
    links: linksInput,
    audience: z.enum(["everyone", "members"]),
    status: z.enum(["live", "paused", "hidden"]),
    position: z.coerce.number().int().min(0).max(99).default(0),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "print" && !v.pricing) {
      ctx.addIssue({ code: "custom", path: ["pricing"], message: "A print desk needs a price list, e.g. Black & white at ₱3 a page." })
    }
    if (v.kind !== "link") return
    if (!isWebLink(v.url)) {
      ctx.addIssue({ code: "custom", path: ["url"], message: "Add the full link, starting with https://." })
    }
  })

export type ServiceInput = z.input<typeof serviceInput>

export const requestInput = z.object({
  message: z
    .string()
    .trim()
    .min(5, "Tell the council what you need.")
    .max(REQUEST_MESSAGE_MAX),
})
