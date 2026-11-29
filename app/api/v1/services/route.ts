import { blockedBy } from "@/lib/flags"
import { servicesFor } from "@/lib/services"
import { sessionFromRequest } from "@/lib/session"

/**
 * GET -> { member, services } for the app's Services tab. Members-only
 * services are listed for everyone but come back `locked`, without their
 * details or link, unless the student is an active member.
 */
export async function GET(request: Request) {
  const blocked = await blockedBy("app", "services")
  if (blocked) return blocked
  const session = await sessionFromRequest(request)
  if (!session) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 })
  }
  return Response.json(await servicesFor(session.user.id))
}
