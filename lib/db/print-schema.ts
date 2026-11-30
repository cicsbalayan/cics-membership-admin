import {
  boolean,
  customType,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

import { service, user } from "./schema"

/*
 * Print desk: students upload a file from the app and the council prints it.
 * Files are kept for one hour only (print-files.ts deletes them), while the
 * job and its price stay as a record.
 */

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
})

/** An uploaded file. Arrives in pieces because Vercel caps request bodies at 4.5 MB. */
export const printFile = pgTable(
  "print_file",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    /** How many pieces the upload is split into. */
    chunks: smallint("chunks").notNull(),
    /** Counted once every piece has arrived; null until then. */
    pages: integer("pages"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("print_file_expires_idx").on(t.expiresAt), index("print_file_user_idx").on(t.userId)]
)

export const printFileChunk = pgTable(
  "print_file_chunk",
  {
    fileId: uuid("file_id")
      .notNull()
      .references(() => printFile.id, { onDelete: "cascade" }),
    idx: smallint("idx").notNull(),
    data: bytea("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.fileId, t.idx] })]
)

/**
 * sent: waiting for the council. printing: being printed. ready: waiting for
 * pickup and payment. claimed: picked up. declined: refused with a reason.
 * expired: the file was deleted before anyone started printing it.
 */
export const printJobStatus = pgEnum("print_job_status", [
  "sent",
  "printing",
  "ready",
  "claimed",
  "declined",
  "expired",
])

export const printJob = pgTable(
  "print_job",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => service.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Null once the file is deleted. */
    fileId: uuid("file_id").references(() => printFile.id, { onDelete: "set null" }),
    fileName: text("file_name").notNull(),
    fileExpiresAt: timestamp("file_expires_at", { withTimezone: true }).notNull(),
    /** Pages in the file. */
    filePages: integer("file_pages").notNull(),
    /** e.g. "1-3, 5"; empty means every page. */
    pageRange: text("page_range").notNull().default(""),
    /** Pages picked by the range, per copy. */
    pages: integer("pages").notNull(),
    copies: smallint("copies").notNull(),
    /** The price list row, e.g. "Black & white". */
    option: text("option").notNull(),
    /** Centavos per page, and the member discount per page (0 for non-members). */
    unitPrice: integer("unit_price").notNull(),
    unitDiscount: integer("unit_discount").notNull(),
    total: integer("total").notNull(),
    member: boolean("member").notNull(),
    note: text("note").notNull().default(""),
    status: printJobStatus("status").notNull().default("sent"),
    /** The council's message to the student, e.g. why it was declined. */
    reply: text("reply"),
    handledBy: text("handled_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("print_job_service_idx").on(t.serviceId, t.createdAt),
    index("print_job_user_idx").on(t.userId),
    index("print_job_status_idx").on(t.status),
  ]
)

export type PrintFile = typeof printFile.$inferSelect
export type PrintJob = typeof printJob.$inferSelect
export type PrintJobStatus = (typeof printJobStatus.enumValues)[number]
