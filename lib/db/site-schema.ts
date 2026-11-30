import { index, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core"

import { serviceStatus, user } from "./schema"

/*
 * The "Student services" list on the CICS website (cics-main-page). Kept
 * apart from the app's `service` table: these are links to the council's
 * web tools, not perks or request desks inside the app.
 */

/** live: listed with an Open link. paused: listed as "Coming soon". hidden: not listed. */
export const siteService = pgTable(
  "site_service",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    /** One of SITE_ICONS; the website falls back to a link icon for names it doesn't know. */
    icon: text("icon").notNull().default("link"),
    /** https:// link, or a page on the website itself such as /membership. */
    url: text("url"),
    status: serviceStatus("status").notNull().default("hidden"),
    /** Lower comes first on the website. */
    position: smallint("position").notNull().default(0),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("site_service_status_idx").on(t.status)]
)

export type SiteService = typeof siteService.$inferSelect
