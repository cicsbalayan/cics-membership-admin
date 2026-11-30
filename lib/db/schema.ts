import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

import type { LetterBody } from "@/lib/letters/model"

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

/* ------------------------------------------------------------------ */
/* Feature flags: switches the council flips from the console          */
/* ------------------------------------------------------------------ */

/**
 * One row per switch that has ever been flipped. A missing row means the
 * switch is on, so a fresh database runs with everything enabled.
 */
export const featureFlag = pgTable("feature_flag", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  /** Shown to students while the switch is off. */
  message: text("message"),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

/* ------------------------------------------------------------------ */
/* Services: perks, links and request desks inside the app             */
/* ------------------------------------------------------------------ */

/** info: details only. link: opens a URL. request: students send the council a request. */
export const serviceKind = pgEnum("service_kind", ["info", "link", "request", "perk", "print"])

export const serviceAudience = pgEnum("service_audience", ["everyone", "members"])

/**
 * A price list in centavos, e.g. printing at ₱3 a page with ₱1 off. The
 * discount applies to whoever may use the service: active members for a
 * members-only service, every student otherwise.
 */
export type ServicePricing = {
  /** What one price is for, e.g. "page". */
  unit: string
  rates: { label: string; price: number; discount: number }[]
}

/** One entry in a service's list of links, e.g. a capstone and its Drive folder. */
export type ServiceLink = { title: string; note: string; url: string }

/** live: usable. paused: listed but switched off. hidden: not in the app. */
export const serviceStatus = pgEnum("service_status", ["live", "paused", "hidden"])

export const service = pgTable(
  "service",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    details: text("details").notNull().default(""),
    icon: text("icon").notNull().default("spark"),
    kind: serviceKind("kind").notNull().default("info"),
    /** For "link" services. Only sent to students allowed to use the service. */
    url: text("url"),
    /** Optional price list with a discount; null when the service has none. */
    pricing: jsonb("pricing").$type<ServicePricing>(),
    /** Optional list of links; like `url`, only sent to students allowed to use it. */
    links: jsonb("links").$type<ServiceLink[]>(),
    audience: serviceAudience("audience").notNull().default("members"),
    status: serviceStatus("status").notNull().default("hidden"),
    /** Lower comes first in the app. */
    position: smallint("position").notNull().default(0),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("service_status_idx").on(t.status)]
)

export const serviceRequestStatus = pgEnum("service_request_status", [
  "open",
  "done",
  "declined",
])

export const serviceRequest = pgTable(
  "service_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => service.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    status: serviceRequestStatus("status").notNull().default("open"),
    /** The council's answer; the student gets it as a personal notification. */
    reply: text("reply"),
    resolvedBy: text("resolved_by").references(() => user.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("service_request_service_idx").on(t.serviceId, t.createdAt),
    index("service_request_user_idx").on(t.userId),
  ]
)

export type FeatureFlag = typeof featureFlag.$inferSelect
export type Service = typeof service.$inferSelect
export type ServiceKind = (typeof serviceKind.enumValues)[number]
export type ServiceAudience = (typeof serviceAudience.enumValues)[number]
export type ServiceStatus = (typeof serviceStatus.enumValues)[number]
export type ServiceRequest = typeof serviceRequest.$inferSelect
export type ServiceRequestStatus = (typeof serviceRequestStatus.enumValues)[number]

/* ------------------------------------------------------------------ */
/* Integrations: the council's Composio and Gemini accounts            */
/* ------------------------------------------------------------------ */

/**
 * One row per connected account ("composio" or "gemini"). `secret` is
 * sealed with AES-GCM (lib/integrations/secret-box.ts) and never leaves the
 * server; `info` holds what the console may show, like the account email.
 */
export const integration = pgTable("integration", {
  key: text("key").primaryKey(),
  secret: text("secret").notNull(),
  info: jsonb("info").$type<Record<string, string>>().notNull().default({}),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

/* ------------------------------------------------------------------ */
/* Letters: printable council letters, for officers only               */
/* ------------------------------------------------------------------ */

export const letter = pgTable(
  "letter",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    /** Which starting point it came from (lib/letters/presets.ts), or "drive". */
    preset: text("preset").notNull().default("blank"),
    body: jsonb("body").$type<LetterBody>().notNull(),
    /** The last brief given to Gemini, so the next draft can build on it. */
    brief: text("brief").notNull().default(""),
    /** Google Doc the letter was last saved to. */
    docId: text("doc_id"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("letter_updated_idx").on(t.updatedAt)]
)

export type Integration = typeof integration.$inferSelect
export type Letter = typeof letter.$inferSelect
