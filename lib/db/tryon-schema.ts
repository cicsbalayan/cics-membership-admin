import { date, pgTable, primaryKey, smallint, text } from "drizzle-orm/pg-core"

import { user } from "./schema"

/**
 * Virtual try-ons per member per day (Asia/Manila), for the daily limit.
 * Only a count: the photos themselves are never stored.
 */
export const tryonUsage = pgTable(
  "tryon_usage",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    count: smallint("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })]
)
