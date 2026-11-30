import "server-only"

import { revalidateTag } from "next/cache"

import { blockedBy } from "@/lib/flags"
import { NOTIFICATIONS_TAG } from "@/lib/notifications"
import { expireOldFiles } from "@/lib/print-files"
import { sessionFromRequest } from "@/lib/session"

/**
 * Shared start of the app's print routes: the Services switch, the session,
 * and the hourly clean-up of old files. Returns a Response to send back
 * when the request can't go ahead.
 */
export async function printStudent(request: Request, { tidy = false } = {}) {
  const blocked = await blockedBy("app", "services")
  if (blocked) return { response: blocked }
  const session = await sessionFromRequest(request)
  if (!session) {
    return { response: Response.json({ error: "Sign in to continue." }, { status: 401 }) }
  }
  if (tidy) await tidyPrintFiles()
  return { userId: session.user.id }
}

/** expireOldFiles() for route handlers, refreshing the inbox stamp when it told anyone. */
export async function tidyPrintFiles() {
  try {
    if ((await expireOldFiles()) > 0) revalidateTag(NOTIFICATIONS_TAG, "max")
  } catch (e) {
    console.error("Couldn't clean up print files", e)
  }
}

export function errorResponse(status: number, error: string) {
  return Response.json({ error }, { status })
}
