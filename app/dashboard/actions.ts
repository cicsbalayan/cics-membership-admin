"use server"

import { and, eq, ne, sql } from "drizzle-orm"
import { refresh } from "next/cache"

import { db } from "@/lib/db"
import { membership } from "@/lib/db/schema"
import { formatMemberNo, newVerifyCode, reviewNoteInput } from "@/lib/membership"
import { requireAdmin } from "@/lib/session"

export type ActionState = { error?: string; ok?: boolean }

/** Approve: assign a member number and a QR verify code (kept if re-approved). */
export async function approveMembership(id: string): Promise<ActionState> {
  const session = await requireAdmin()

  const current = await db.query.membership.findFirst({
    where: eq(membership.id, id),
  })
  if (!current) return { error: "Application not found." }
  if (current.status === "approved") return { ok: true }

  let memberNo = current.memberNo
  if (!memberNo) {
    const result = await db.execute<{ n: number }>(
      sql`select nextval('member_no_seq')::int as n`
    )
    memberNo = formatMemberNo(current.academicYear, Number(result.rows[0].n))
  }

  await db
    .update(membership)
    .set({
      status: "approved",
      memberNo,
      verifyCode: current.verifyCode ?? newVerifyCode(),
      reviewNote: null,
      reviewedBy: session.user.id,
      reviewedAt: new Date(),
    })
    .where(and(eq(membership.id, id), ne(membership.status, "approved")))

  refresh()
  return { ok: true }
}

/** Reject a pending application, or revoke an approved membership. */
export async function rejectMembership(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin()

  const note = reviewNoteInput.safeParse(formData.get("note"))
  if (!note.success) return { error: note.error.issues[0]?.message }

  const updated = await db
    .update(membership)
    .set({
      status: "rejected",
      reviewNote: note.data,
      reviewedBy: session.user.id,
      reviewedAt: new Date(),
    })
    .where(eq(membership.id, id))
    .returning({ id: membership.id })
  if (updated.length === 0) return { error: "Application not found." }

  refresh()
  return { ok: true }
}
