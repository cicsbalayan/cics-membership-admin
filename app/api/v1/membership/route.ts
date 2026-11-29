import { eq } from "drizzle-orm"

import { currentAcademicYear } from "@/lib/academic-year"
import { db } from "@/lib/db"
import { membership } from "@/lib/db/schema"
import { blockedBy } from "@/lib/flags"
import { applicationInput, toClientMembership } from "@/lib/membership"
import { sessionFromRequest } from "@/lib/session"

/**
 * The mobile app's membership endpoint.
 * GET  -> the signed-in student's membership, or null.
 * POST -> submit an application, or resubmit a rejected one.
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
  })
  return Response.json({ membership: row ? toClientMembership(row) : null })
}

export async function POST(request: Request) {
  const blocked = await blockedBy("app", "applications")
  if (blocked) return blocked
  const session = await sessionFromRequest(request)
  if (!session) return error(401, "Sign in to continue.")

  const body = await request.json().catch(() => null)
  const parsed = applicationInput.safeParse(body)
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    return Response.json(
      { error: first?.message ?? "Check the form and try again.", issues: parsed.error.issues },
      { status: 422 }
    )
  }
  const input = parsed.data

  const existing = await db.query.membership.findFirst({
    where: eq(membership.userId, session.user.id),
  })
  if (existing && existing.status !== "rejected") {
    return error(
      409,
      existing.status === "approved"
        ? "You are already a CICS member."
        : "Your application is already under review."
    )
  }

  const takenBy = await db.query.membership.findFirst({
    where: eq(membership.srCode, input.srCode),
    columns: { userId: true },
  })
  if (takenBy && takenBy.userId !== session.user.id) {
    return error(409, "That SR code is already used by another account.")
  }

  const values = {
    fullName: input.fullName,
    srCode: input.srCode,
    program: "BSIT",
    yearLevel: input.yearLevel,
    section: input.section.toUpperCase(),
    contactNumber: input.contactNumber ?? null,
    academicYear: currentAcademicYear(),
    status: "pending" as const,
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    submittedAt: new Date(),
  }

  const [row] = existing
    ? await db
        .update(membership)
        .set(values)
        .where(eq(membership.id, existing.id))
        .returning()
    : await db
        .insert(membership)
        .values({ ...values, userId: session.user.id })
        .returning()

  return Response.json({ membership: toClientMembership(row) }, { status: 201 })
}
