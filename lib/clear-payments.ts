import "server-only"

import { z } from "zod"

/**
 * Membership-fee payments recorded in Project C.L.E.A.R, the council's
 * public ledger (github.com/cicsbalayan/project-clear). Officers list payer
 * SR codes on each Membership fees collection there; this asks C.L.E.A.R
 * for the ones naming a student, using a shared key.
 *
 * Env: CLEAR_API_URL (https://cics-project-clear.vercel.app) and
 * CLEAR_API_KEY (C.L.E.A.R's MEMBERSHIP_API_KEY).
 */

const TIMEOUT_MS = 8_000

const paymentSchema = z.object({
  id: z.string(),
  paidOn: z.string(),
  description: z.string(),
  amountCentavos: z.number(),
  reference: z.string().nullable(),
  receiptUrl: z.string().nullable(),
  period: z.string(),
  /** How many students this collection covered; 1 for a single payment. */
  groupSize: z.number(),
  eventName: z.string().nullable(),
})

const responseSchema = z.object({ payments: z.array(paymentSchema) })

export type ClearPayment = z.infer<typeof paymentSchema>

export class ClearError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

function config() {
  const url = process.env.CLEAR_API_URL?.trim().replace(/\/$/, "")
  const key = process.env.CLEAR_API_KEY?.trim()
  return url && key ? { url, key } : null
}

/** Public ledger address for the app's "open the ledger" link, or null when not set up. */
export function clearLedgerUrl() {
  return config()?.url ?? null
}

/**
 * C.L.E.A.R's admin, for the console's Ledger link. It shares this
 * database, so console admins sign in there with the same account.
 */
export function clearAdminUrl() {
  const url = process.env.CLEAR_API_URL?.trim().replace(/\/$/, "")
  return url ? `${url}/admin` : null
}

export async function paymentsFor(srCode: string): Promise<ClearPayment[]> {
  const cfg = config()
  if (!cfg) throw new ClearError(503, "Payment history isn't available yet. Check back soon.")

  let res: Response
  try {
    res = await fetch(
      `${cfg.url}/api/v1/membership-payments?srCode=${encodeURIComponent(srCode)}`,
      {
        headers: { Authorization: `Bearer ${cfg.key}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    )
  } catch {
    throw new ClearError(502, "Can't reach Project C.L.E.A.R right now. Try again in a bit.")
  }
  if (!res.ok) {
    console.error(`C.L.E.A.R membership-payments answered ${res.status}`)
    throw new ClearError(502, "Project C.L.E.A.R couldn't load your payments. Try again later.")
  }
  const parsed = responseSchema.safeParse(await res.json().catch(() => null))
  if (!parsed.success) {
    console.error("C.L.E.A.R membership-payments sent an unexpected shape", parsed.error.issues[0])
    throw new ClearError(502, "Project C.L.E.A.R sent something unexpected. Try again later.")
  }
  return parsed.data.payments
}
