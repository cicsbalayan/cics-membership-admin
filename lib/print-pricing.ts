/*
 * Print pricing, shared by the server, the console and the app. Keep this
 * file identical to cics-membership-app's src/lib/print-pricing.ts so the
 * phone, the console and the saved job always agree on the total.
 * Amounts are in centavos.
 */

export const PRINT_MAX_COPIES = 50
export const PAGE_RANGE_MAX = 80

export type PrintRate = { label: string; price: number; discount: number }

export type RangeResult = { ok: true; pages: number } | { ok: false; error: string }

/**
 * Counts the pages a range picks from a file, e.g. "1-3, 5" picks 4.
 * An empty range means every page. Repeated pages count once.
 */
export function countRange(range: string, filePages: number): RangeResult {
  const text = range.trim()
  if (!text) return { ok: true, pages: filePages }
  if (text.length > PAGE_RANGE_MAX) return { ok: false, error: "Shorten the page range." }
  const picked = new Set<number>()
  for (const raw of text.split(",")) {
    const part = raw.trim()
    if (!part) continue
    const m = part.match(/^(\d{1,5})(?:\s*-\s*(\d{1,5}))?$/)
    if (!m) return { ok: false, error: `"${part}" isn't a page or range. Write it like 1-3, 5.` }
    const from = Number(m[1])
    const to = m[2] ? Number(m[2]) : from
    if (from < 1 || to < from) return { ok: false, error: `"${part}" isn't a valid range.` }
    if (to > filePages) {
      return { ok: false, error: `The file has ${filePages} page${filePages === 1 ? "" : "s"}.` }
    }
    for (let page = from; page <= to; page++) picked.add(page)
  }
  if (picked.size === 0) return { ok: false, error: "Pick at least one page." }
  return { ok: true, pages: picked.size }
}

export type PrintQuote = {
  /** Pages per copy. */
  pages: number
  copies: number
  /** Pages printed in all: pages × copies. */
  printed: number
  unitPrice: number
  /** Taken off each printed page; 0 unless the student is an active member. */
  unitDiscount: number
  /** Before the discount. */
  subtotal: number
  discount: number
  total: number
}

/** The price of a job. Only active members get the discount. */
export function quotePrint(input: {
  rate: PrintRate
  pages: number
  copies: number
  member: boolean
}): PrintQuote {
  const { rate, pages, copies, member } = input
  const unitDiscount = member ? Math.min(Math.max(rate.discount, 0), rate.price) : 0
  const printed = pages * copies
  const subtotal = printed * rate.price
  const discount = printed * unitDiscount
  return {
    pages,
    copies,
    printed,
    unitPrice: rate.price,
    unitDiscount,
    subtotal,
    discount,
    total: subtotal - discount,
  }
}
