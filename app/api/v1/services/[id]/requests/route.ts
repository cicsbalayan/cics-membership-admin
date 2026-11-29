import { blockedBy } from "@/lib/flags"
import { requestInput } from "@/lib/service-input"
import { createRequest } from "@/lib/services"
import { sessionFromRequest } from "@/lib/session"

/** POST { message } -> { request }: sends the council a request for this service. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/services/[id]/requests">
) {
  const blocked = await blockedBy("app", "services")
  if (blocked) return blocked
  const session = await sessionFromRequest(request)
  if (!session) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 })
  }
  const parsed = requestInput.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Write your request." },
      { status: 422 }
    )
  }
  const { id } = await ctx.params
  const result = await createRequest(session.user.id, id, parsed.data.message)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json({ request: result.request }, { status: 201 })
}
