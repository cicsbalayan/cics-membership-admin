"use server"

import { and, eq, inArray } from "drizzle-orm"
import { refresh, updateTag } from "next/cache"

import { db } from "@/lib/db"
import { notification, user } from "@/lib/db/schema"
import { studentAccounts } from "@/lib/roles"
import {
  NOTIFICATIONS_TAG,
  createNotification,
  sendInput,
  type SendInput,
} from "@/lib/notifications"
import { requireAdmin } from "@/lib/session"

export type SendState = { error?: string; sentTo?: string }

export async function sendNotification(input: SendInput): Promise<SendState> {
  const session = await requireAdmin()

  const parsed = sendInput.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const { title, body, kind, audience } = parsed.data

  let recipients: string[] = []
  if (audience === "direct") {
    // Only real student accounts; ids from a stale picker are dropped.
    const rows = await db
      .select({ id: user.id })
      .from(user)
      .where(
        and(
          inArray(user.id, parsed.data.recipients),
          studentAccounts()
        )
      )
    recipients = rows.map((r) => r.id)
    if (recipients.length === 0) return { error: "Those students no longer exist." }
  }

  await createNotification({
    title,
    body,
    kind,
    audience,
    sentBy: session.user.id,
    recipients,
  })

  updateTag(NOTIFICATIONS_TAG)
  refresh()
  return {
    sentTo:
      audience === "everyone"
        ? "everyone with the app"
        : audience === "members"
          ? "all active members"
          : `${recipients.length} student${recipients.length === 1 ? "" : "s"}`,
  }
}

/** Removes a notification from every inbox. */
export async function deleteNotification(id: string): Promise<{ error?: string }> {
  await requireAdmin()
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Notification not found." }
  await db.delete(notification).where(eq(notification.id, id))
  updateTag(NOTIFICATIONS_TAG)
  refresh()
  return {}
}
