/**
 * Creates (or promotes) a council admin account.
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME="..." npm run admin:create
 *
 * Reads DATABASE_URL and BETTER_AUTH_* from .env.local.
 */
import { config } from "dotenv"

config({ path: ".env.local" })
config()

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  const name = process.env.ADMIN_NAME?.trim() || "CICS Admin"
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD.")
  }

  // Admins may use any email, so skip the school-domain sign-up rule here.
  process.env.ALLOWED_EMAIL_DOMAIN = ""

  const { eq } = await import("drizzle-orm")
  const { db } = await import("../lib/db")
  const { user } = await import("../lib/db/schema")
  const { auth } = await import("../lib/auth")

  const existing = await db.query.user.findFirst({ where: eq(user.email, email) })
  if (!existing) {
    await auth.api.signUpEmail({ body: { email, password, name } })
    console.log(`Created account ${email}`)
  } else {
    console.log(`Account ${email} already exists`)
  }

  await db
    .update(user)
    .set({ role: "admin", emailVerified: true })
    .where(eq(user.email, email))
  console.log(`${email} is now an admin.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
