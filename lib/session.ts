import "server-only"

import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}

/** For admin pages and actions. Call it inside a Suspense boundary. */
export async function requireAdmin() {
  const session = await getSession()
  if (!session) redirect("/login")
  if (session.user.role !== "admin") redirect("/login?error=not-admin")
  return session
}

/** For the mobile API: reads the Better Auth cookie the Expo client sends. */
export async function sessionFromRequest(request: Request) {
  return auth.api.getSession({ headers: request.headers })
}
