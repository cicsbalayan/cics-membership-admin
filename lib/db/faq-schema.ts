import { boolean, index, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core"

import { user } from "./schema"

/** Questions and answers on the app's Help & FAQs screen. */
export const faq = pgTable(
  "faq",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    /** Groups questions on the screen, e.g. "Membership". Empty goes under "General". */
    category: text("category").notNull().default(""),
    published: boolean("published").notNull().default(false),
    /** Lower comes first. */
    position: smallint("position").notNull().default(0),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("faq_published_idx").on(t.published)]
)

export type Faq = typeof faq.$inferSelect
