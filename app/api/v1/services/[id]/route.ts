import { blockedBy } from "@/lib/flags"
import { tidyPrintFiles } from "@/lib/print-api"
import { serviceFor } from "@/lib/services"
import { sessionFromRequest } from "@/lib/session"

/**
 * GET -> { member, service, requests, printJobs }: one service with the
 * student's own requests (request desks) or print jobs (print desks).
 */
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
  // Tells students whose waiting jobs ran out of time; the list already shows them as expired.
  if (found.service.kind === "print") await tidyPrintFiles()
  return Response.json(found)
}
