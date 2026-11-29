import { latestNotificationAt } from "@/lib/notifications"

/**
 * GET -> { latest: ISO time of the newest notification, or null }.
 *
 * Public and served from the cache, so the app's background check (every
 * ~30 minutes on every phone) doesn't wake the database. The app only
 * fetches its full inbox when this changes.
 */
export async function GET() {
  return Response.json({ latest: await latestNotificationAt() })
}
