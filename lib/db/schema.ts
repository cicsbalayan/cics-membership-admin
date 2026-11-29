import {
  boolean,
  index,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

/* ------------------------------------------------------------------ */
/* Better Auth tables (email + password, admin plugin fields).         */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
})

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("session_user_id_idx").on(t.userId)]
)

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("account_user_id_idx").on(t.userId)]
)

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)]
)

/* ------------------------------------------------------------------ */
/* CICS membership                                                     */
/* ------------------------------------------------------------------ */

export const membershipStatus = pgEnum("membership_status", [
  "pending",
  "approved",
  "rejected",
])

/** Member numbers keep counting across academic years: CICS-2627-0001. */
export const memberNoSeq = pgSequence("member_no_seq", { startWith: 1 })

/** One membership per student account; a rejected one can be resubmitted. */
export const membership = pgTable(
  "membership",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    srCode: text("sr_code").notNull().unique(),
    program: text("program").notNull().default("BSIT"),
    yearLevel: smallint("year_level").notNull(),
    section: text("section").notNull(),
    contactNumber: text("contact_number"),
    academicYear: text("academic_year").notNull(),
    status: membershipStatus("status").notNull().default("pending"),
    /** Assigned on approval. */
    memberNo: text("member_no").unique(),
    /** Random code behind the QR on the digital ID; checked at /verify/[code]. */
    verifyCode: text("verify_code").unique(),
    reviewNote: text("review_note"),
    reviewedBy: text("reviewed_by").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("membership_status_idx").on(t.status),
    index("membership_submitted_idx").on(t.submittedAt),
  ]
)

export type Membership = typeof membership.$inferSelect
export type MembershipStatus = (typeof membershipStatus.enumValues)[number]

/* ------------------------------------------------------------------ */
/* Notifications: announcements and updates from the council           */
/* ------------------------------------------------------------------ */

/** "membership" is sent automatically when an application is reviewed. */
export const notificationKind = pgEnum("notification_kind", [
  "announcement",
  "update",
  "membership",
])

/**
 * Who sees it. "everyone" and "members" are evaluated when the app reads its
 * feed, so a student approved later still sees earlier member announcements.
 * "direct" goes only to the users in notification_recipient.
 */
export const notificationAudience = pgEnum("notification_audience", [
  "everyone",
  "members",
  "direct",
])

export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    kind: notificationKind("kind").notNull().default("announcement"),
    audience: notificationAudience("audience").notNull(),
    sentBy: text("sent_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("notification_created_idx").on(t.createdAt)]
)

/** Recipients of a "direct" notification. */
export const notificationRecipient = pgTable(
  "notification_recipient",
  {
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notification.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.notificationId, t.userId] }),
    index("notification_recipient_user_idx").on(t.userId),
  ]
)

/** One row per notification a student has opened in the app. */
export const notificationRead = pgTable(
  "notification_read",
  {
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notification.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.notificationId, t.userId] }),
    index("notification_read_user_idx").on(t.userId),
  ]
)

export type Notification = typeof notification.$inferSelect
export type NotificationKind = (typeof notificationKind.enumValues)[number]
export type NotificationAudience = (typeof notificationAudience.enumValues)[number]
