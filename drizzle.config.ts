import { config } from "dotenv"
import { defineConfig } from "drizzle-kit"

config({ path: ".env.local" })
config()

export default defineConfig({
  schema: [
    "./lib/db/schema.ts",
    "./lib/db/site-schema.ts",
    "./lib/db/print-schema.ts",
    "./lib/db/faq-schema.ts",
    "./lib/db/ledger-schema.ts",
  ],
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
  strict: true,
  verbose: true,
})
