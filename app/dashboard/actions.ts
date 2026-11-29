"use server"

import { and, eq, ne, sql } from "drizzle-orm"
import { refresh, updateTag } from "next/cache"

import { db } from "@/lib/db"
import { membership } from "@/lib/db/schema"
import { formatMemberNo, newVerifyCode, reviewNoteInput } from "@/lib/membership"
import { NOTIFICATIONS_TAG, createNotification } from "@/lib/notifications"
import { requireAdmin } from "@/lib/session"

export type ActionState = { error?: string; ok?: boolean }

/**
 * Tells the student about the council's decision in the app. The review is
 * already saved, so a failure here is logged rather than reported.
 */
async function notifyStudent(
  userId: string,
  sentBy: string,
  title: string,
  body: string
) {
  try {
    await createNotification({
      title,
      body,
      kind: "membership",
      audience: "direct",
      sentBy,
      recipients: [userId],
    })
    updateTag(NOTIFICATIONS_TAG)
  } catch (e) {
    console.error("Couldn't send the membership notification", e)
  }
}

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

  const approved = await db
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
    .returning({ id: membership.id })

  if (approved.length > 0) {
    await notifyStudent(
      current.userId,
      session.user.id,
      "You're a CICS member!",
      `Your membership for AY ${current.academicYear} is approved. Your member number is ${memberNo}. Open the app to see your digital ID.`
    )
  }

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

  const current = await db.query.membership.findFirst({
    where: eq(membership.id, id),
    columns: { userId: true, status: true },
  })
  if (!current) return { error: "Application not found." }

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

  await notifyStudent(
    current.userId,
    session.user.id,
    current.status === "approved"
      ? "Your CICS membership was revoked"
      : "Your application needs changes",
    current.status === "approved"
      ? note.data
      : `${note.data}\n\nOpen the app to fix and resubmit your application.`
  )

  refresh()
  return { ok: true }
}
