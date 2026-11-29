import { blockedBy } from "@/lib/flags"
import { serviceFor } from "@/lib/services"
import { sessionFromRequest } from "@/lib/session"

/** GET -> { member, service, requests }: one service and the student's own requests. */
export async function GET(request: Request, ctx: RouteContext<"/api/v1/services/[id]">) {
  const blocked = await blockedBy("app", "services")
  if (blocked) return blocked
  const session = await sessionFromRequest(request)
  if (!session) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 })
  }
  const { id } = await ctx.params
  const found = await serviceFor(session.user.id, id)
  if (!found) {
    return Response.json({ error: "That service isn't available." }, { status: 404 })
  }
  return Response.json(found)
}
