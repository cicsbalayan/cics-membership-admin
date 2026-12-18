import "server-only"

import { randomUUID } from "node:crypto"
import { and, desc, eq, exists, inArray, max, or, sql } from "drizzle-orm"
import { cacheLife, cacheTag } from "next/cache"
import { z } from "zod"

import { db } from "@/lib/db"
import { BODY_MAX, TITLE_MAX } from "@/lib/notification-labels"
import {
  membership,
  notification,
  notificationRead,
  notificationRecipient,
  user,
  type NotificationAudience,
  type NotificationKind,
} from "@/lib/db/schema"
import { studentAccounts } from "@/lib/roles"

/** Cache tag for everything derived from the notification table. */
export const NOTIFICATIONS_TAG = "notifications"

/** What an admin sends from the console. */
export const sendInput = z
  .object({
    title: z.string().trim().min(3, "Add a title.").max(TITLE_MAX),
    body: z.string().trim().min(3, "Write the message.").max(BODY_MAX),
    kind: z.enum(["announcement", "update"]),
    audience: z.enum(["everyone", "members", "direct"]),
    recipients: z.array(z.string().min(1).max(64)).max(500).default([]),
  })
  .refine((v) => v.audience !== "direct" || v.recipients.length > 0, {
    message: "Pick at least one student.",
    path: ["recipients"],
  })

export type SendInput = z.input<typeof sendInput>

/**
 * Inserts a notification and, for "direct" ones, its recipients in one
 * transaction. Callers in Server Actions must call updateTag(NOTIFICATIONS_TAG).
 */
export async function createNotification(input: {
  title: string
  body: string
  kind: NotificationKind
  audience: NotificationAudience
  sentBy: string | null
  recipients?: string[]
}) {
  const id = randomUUID()
  const recipients = [...new Set(input.recipients ?? [])]
  const insert = db.insert(notification).values({
    id,
    title: input.title,
    body: input.body,
    kind: input.kind,
    audience: input.audience,
    sentBy: input.sentBy,
  })
  if (input.audience === "direct" && recipients.length > 0) {
    await db.batch([
      insert,
      db
        .insert(notificationRecipient)
        .values(recipients.map((userId) => ({ notificationId: id, userId }))),
    ])
  } else {
    await insert
  }
  return id
}

/* ------------------------------------------------------------------ */
/* Mobile app feed                                                     */
/* ------------------------------------------------------------------ */

/** Approved membership right now. */
export async function isActiveMember(userId: string) {
  const row = await db.query.membership.findFirst({
    where: and(eq(membership.userId, userId), eq(membership.status, "approved")),
    columns: { id: true },
  })
  return !!row
}

/** Notifications a student can see, newest first. */
export async function feedFor(user: { id: string; createdAt: Date }, limit = 50) {
  const member = await isActiveMember(user.id)
  const visible = or(
    eq(notification.audience, "everyone"),
    member ? eq(notification.audience, "members") : undefined,
    and(
      eq(notification.audience, "direct"),
      exists(
        db
          .select({ one: sql`1` })
          .from(notificationRecipient)
          .where(
            and(
              eq(notificationRecipient.notificationId, notification.id),
              eq(notificationRecipient.userId, user.id)
            )
          )
      )
    )
  )

  const rows = await db
    .select({
      id: notification.id,
      title: notification.title,
      body: notification.body,
      kind: notification.kind,
      audience: notification.audience,
      createdAt: notification.createdAt,
      readAt: notificationRead.readAt,
    })
    .from(notification)
    .leftJoin(
      notificationRead,
      and(
        eq(notificationRead.notificationId, notification.id),
        eq(notificationRead.userId, user.id)
      )
    )
    .where(visible)
    .orderBy(desc(notification.createdAt))
    .limit(limit)

  return rows.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    kind: n.kind,
    personal: n.audience === "direct",
    createdAt: n.createdAt.toISOString(),
    // Announcements from before the account existed don't count as unread.
    read: n.readAt !== null || n.createdAt < user.createdAt,
  }))
}

export type ClientNotification = Awaited<ReturnType<typeof feedFor>>[number]

/** Marks notifications read. Only ones in the student's own feed are touched. */
export async function markRead(
  user: { id: string; createdAt: Date },
  ids: string[] | "all"
) {
  const feed = await feedFor(user, 200)
  const wanted = ids === "all" ? null : new Set(ids)
  const toMark = feed.filter((n) => !n.read && (!wanted || wanted.has(n.id)))
  if (toMark.length > 0) {
    await db
      .insert(notificationRead)
      .values(toMark.map((n) => ({ notificationId: n.id, userId: user.id })))
      .onConflictDoNothing()
  }
  return toMark.map((n) => n.id)
}

/**
 * When the newest notification was sent. Public and cached, so phones can
 * check it in the background without waking the database; sending or
 * deleting a notification refreshes it via updateTag(NOTIFICATIONS_TAG).
 */
export async function latestNotificationAt() {
  "use cache"
  cacheTag(NOTIFICATIONS_TAG)
  cacheLife("hours")
  const [row] = await db.select({ at: max(notification.createdAt) }).from(notification)
  return row?.at ? new Date(row.at).toISOString() : null
}

/* ------------------------------------------------------------------ */
/* Admin console                                                       */
/* ------------------------------------------------------------------ */

/** Notifications admins wrote (automatic membership ones are left out). */
export async function listSent(limit = 100) {
  const rows = await db.query.notification.findMany({
    where: (n, { ne }) => ne(n.kind, "membership"),
    orderBy: (n) => desc(n.createdAt),
    limit,
  })
  if (rows.length === 0) return []
  const ids = rows.map((r) => r.id)
  const senderIds = [...new Set(rows.flatMap((r) => (r.sentBy ? [r.sentBy] : [])))]

  const [reads, recipients, senders] = await Promise.all([
    db
      .select({ id: notificationRead.notificationId, n: sql<number>`count(*)::int` })
      .from(notificationRead)
      .where(inArray(notificationRead.notificationId, ids))
      .groupBy(notificationRead.notificationId),
    db
      .select({ notificationId: notificationRecipient.notificationId, name: user.name })
      .from(notificationRecipient)
      .innerJoin(user, eq(user.id, notificationRecipient.userId))
      .where(inArray(notificationRecipient.notificationId, ids))
      .orderBy(user.name),
    senderIds.length
      ? db.query.user.findMany({
          where: (u) => inArray(u.id, senderIds),
          columns: { id: true, name: true },
        })
      : Promise.resolve([]),
  ])

  return rows.map((r) => ({
    ...r,
    readCount: reads.find((x) => x.id === r.id)?.n ?? 0,
    recipients: recipients
      .filter((x) => x.notificationId === r.id)
      .map((x) => x.name),
    senderName: senders.find((s) => s.id === r.sentBy)?.name ?? null,
  }))
}

export type SentNotification = Awaited<ReturnType<typeof listSent>>[number]

/** Every student account, for the recipient picker. */
export async function listStudents() {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      srCode: membership.srCode,
      memberNo: membership.memberNo,
      status: membership.status,
    })
    .from(user)
    .leftJoin(membership, eq(membership.userId, user.id))
    .where(studentAccounts())
    .orderBy(user.name)
}

export type Student = Awaited<ReturnType<typeof listStudents>>[number]
