import { eq } from "drizzle-orm"

import { ClearError, clearLedgerUrl, paymentsFor } from "@/lib/clear-payments"
import { db } from "@/lib/db"
import { membership } from "@/lib/db/schema"
import { blockedBy } from "@/lib/flags"
import { sessionFromRequest } from "@/lib/session"

/**
 * GET -> the signed-in student's membership-fee payments, as recorded in
 * Project C.L.E.A.R under their SR code. Looked up by the SR code on their
 * membership, never one the app sends, so students only see their own.
 * A rejected application (often a wrong SR code) sees nothing until it's
 * resubmitted.
 */

function error(status: number, message: string) {
  return Response.json({ error: message }, { status })
}

export async function GET(request: Request) {
  const blocked = await blockedBy("app")
  if (blocked) return blocked
  const session = await sessionFromRequest(request)
  if (!session) return error(401, "Sign in to continue.")

  const row = await db.query.membership.findFirst({
    where: eq(membership.userId, session.user.id),
    columns: { srCode: true, status: true },
  })
  if (!row || row.status === "rejected") {
    return error(404, "Apply for membership first. Your payments show up here once your SR code is on file.")
  }

  try {
    const payments = await paymentsFor(row.srCode)
    return Response.json(
      { srCode: row.srCode, payments, ledgerUrl: clearLedgerUrl() },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  } catch (e) {
    if (e instanceof ClearError) return error(e.status, e.message)
    throw e
  }
}
