import { z } from "zod"

import { blockedBy } from "@/lib/flags"
import { markRead } from "@/lib/notifications"
import { sessionFromRequest } from "@/lib/session"

const body = z.union([
  z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }),
  z.object({ all: z.literal(true) }),
])

/** POST { ids: [...] } or { all: true } -> marks those notifications read. */
export async function POST(request: Request) {
  const blocked = await blockedBy("app")
  if (blocked) return blocked
  const session = await sessionFromRequest(request)
  if (!session) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 })
  }
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: "Send { ids } or { all: true }." }, { status: 422 })
  }
  const marked = await markRead(
    session.user,
    "all" in parsed.data ? "all" : parsed.data.ids
  )
  return Response.json({ marked })
}
