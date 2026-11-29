import { expo } from "@better-auth/expo"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { nextCookies } from "better-auth/next-js"
import { admin } from "better-auth/plugins"

import { db } from "@/lib/db"
import * as schema from "@/lib/db/schema"

/** Students sign up with their school account, e.g. 23-12345@g.batstate-u.edu.ph. */
const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN?.trim().toLowerCase()

/** Deep-link scheme of the mobile app (cics-membership-app/app.json). */
export const APP_SCHEME = "cicsmember"

export const auth = betterAuth({
  appName: "CICS Membership",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  session: {
    // Students stay signed in on their phone for a month.
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  trustedOrigins: [
    `${APP_SCHEME}://`,
    // Expo Go and dev builds during development.
    ...(process.env.NODE_ENV === "development" ? ["exp://"] : []),
  ],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return
      // Sign-ups from the app honour the console's switches. Direct
      // auth.api calls (npm run admin:create) have no request and skip them;
      // the import is lazy because lib/flags only loads inside Next.
      if (ctx.request) {
        const { getFlags } = await import("@/lib/flags")
        const flags = await getFlags()
        const off = [flags.app, flags.signUps].find((f) => !f.enabled)
        if (off) {
          throw new APIError("SERVICE_UNAVAILABLE", {
            message: off.message ?? "New accounts are closed for now.",
          })
        }
      }
      if (!allowedDomain) return
      const email = String(ctx.body?.email ?? "").trim().toLowerCase()
      if (!email.endsWith(`@${allowedDomain}`)) {
        throw new APIError("BAD_REQUEST", {
          message: `Sign up with your @${allowedDomain} school email.`,
        })
      }
    }),
  },
  // nextCookies must stay last so Server Actions can set auth cookies.
  plugins: [admin(), expo(), nextCookies()],
})

export type Session = typeof auth.$Infer.Session
