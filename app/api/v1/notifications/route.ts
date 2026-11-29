import { blockedBy } from "@/lib/flags"
import { feedFor } from "@/lib/notifications"
import { sessionFromRequest } from "@/lib/session"

/**
 * The mobile app's inbox.
 * GET -> the signed-in student's notifications (newest 50) and unread count.
 */
export async function GET(request: Request) {
  const blocked = await blockedBy("app")
  if (blocked) return blocked
  const session = await sessionFromRequest(request)
  if (!session) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 })
  }
  const notifications = await feedFor(session.user)
  return Response.json({
    notifications,
    unread: notifications.filter((n) => !n.read).length,
  })
}
