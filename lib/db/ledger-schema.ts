import { sql } from "drizzle-orm"
import {
  bigint,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

import { user } from "./schema"

/*
 * The council ledger. Console admins manage it under Ledger in the sidebar
 * (app/dashboard/ledger). Project C.L.E.A.R (cicsbalayan/project-clear), the
 * public ledger site, only reads it from this same database: its
 * db/schema.ts mirrors these tables. This file owns their migrations.
 */

/** Academic year start (Aug–Jul) of a date column. Mirrors project-clear lib/terms.ts. */
const academicYearOf = (col: string) =>
  sql.raw(
    `(CASE WHEN EXTRACT(MONTH FROM ${col}) >= 8 THEN EXTRACT(YEAR FROM ${col})::int ELSE EXTRACT(YEAR FROM ${col})::int - 1 END)`
  )

/** first (Aug–Dec), second (Jan–May) or summer (Jun–Jul). Mirrors project-clear lib/terms.ts. */
const termOf = (col: string) =>
  sql.raw(
    `(CASE WHEN EXTRACT(MONTH FROM ${col}) >= 8 THEN 'first' WHEN EXTRACT(MONTH FROM ${col}) <= 5 THEN 'second' ELSE 'summer' END)`
  )

/** Council events (Git Started, TECHQUEST, …) that ledger entries can be tagged with. */
export const ledgerEvent = pgTable(
  "ledger_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    heldOn: date("held_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }),
    description: text("description"),
    academicYear: integer("academic_year")
      .notNull()
      .generatedAlwaysAs(academicYearOf("held_on")),
    term: text("term", { enum: ["first", "second", "summer"] })
      .notNull()
      .generatedAlwaysAs(termOf("held_on")),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ledger_event_period_idx").on(t.academicYear, t.term, t.heldOn),
    check("ledger_event_dates_ordered", sql`${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.heldOn}`),
  ]
)

/** One row per collection or expense. Amounts are whole centavos. */
export const ledgerTransaction = pgTable(
  "ledger_transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    kind: text("kind", { enum: ["collection", "expense"] }).notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    amountCentavos: bigint("amount_centavos", { mode: "number" }).notNull(),
    counterparty: text("counterparty"),
    reference: text("reference"),
    receiptUrl: text("receipt_url"),
    eventId: uuid("event_id").references(() => ledgerEvent.id, { onDelete: "set null" }),
    /** Membership fees only: SR codes this collection covers. Never public. */
    payerSrCodes: text("payer_sr_codes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    academicYear: integer("academic_year")
      .notNull()
      .generatedAlwaysAs(academicYearOf("occurred_on")),
    term: text("term", { enum: ["first", "second", "summer"] })
      .notNull()
      .generatedAlwaysAs(termOf("occurred_on")),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ledger_transaction_period_idx").on(t.academicYear, t.term, t.occurredOn),
    index("ledger_transaction_date_idx").on(t.occurredOn),
    index("ledger_transaction_event_idx").on(t.eventId),
    index("ledger_transaction_payers_idx").using("gin", t.payerSrCodes),
    check("ledger_transaction_amount_positive", sql`${t.amountCentavos} > 0`),
    check("ledger_transaction_kind_valid", sql`${t.kind} IN ('collection', 'expense')`),
  ]
)

/** Every change made to the ledger, with before/after copies. */
export const ledgerAuditLog = pgTable(
  "ledger_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    action: text("action").notNull(),
    transactionId: uuid("transaction_id"),
    summary: text("summary").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
  },
  (t) => [index("ledger_audit_created_idx").on(t.createdAt)]
)
