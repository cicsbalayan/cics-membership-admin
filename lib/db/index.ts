import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"

import * as faqSchema from "./faq-schema"
import * as ledgerSchema from "./ledger-schema"
import * as printSchema from "./print-schema"
import * as appSchema from "./schema"
import * as siteSchema from "./site-schema"

const schema = { ...appSchema, ...siteSchema, ...printSchema, ...faqSchema, ...ledgerSchema }

const url = process.env.DATABASE_URL
if (!url) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.")
}

/** Neon over HTTP: one round trip per query, no connection pool to manage. */
export const db = drizzle(neon(url), { schema, casing: "snake_case" })
