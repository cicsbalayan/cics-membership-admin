import { blockedBy } from "@/lib/flags"
import { isActiveMember } from "@/lib/notifications"
import { sessionFromRequest } from "@/lib/session"
import {
  claimTryOn,
  dailyLimit,
  parseTryOnForm,
  refundTryOn,
  renderTryOn,
  tryOnReady,
  TryOnError,
  usedToday,
} from "@/lib/tryon"

/**
 * Virtual try-on, for active members while the council's "Virtual try-on"
 * switch is on (it starts off).
 * GET  -> { ready, dailyLimit, used, remaining } for the signed-in member.
 * POST -> multipart person, garment, category, garmentPhotoType;
 *         answers { image (JPEG data URL), remaining }.
 */

// Waking the GPU and rendering can take a minute or two.
export const maxDuration = 300

const NO_STORE = { "Cache-Control": "private, no-store" }

function error(status: number, message: string) {
  return Response.json({ error: message }, { status })
}

async function memberFrom(request: Request) {
  const session = await sessionFromRequest(request)
  if (!session) return error(401, "Sign in to continue.")
  if (!(await isActiveMember(session.user.id))) {
    return error(403, "Virtual try-on is for active CICS members.")
  }
  return session.user.id
}

export async function GET(request: Request) {
  const blocked = await blockedBy("app", "tryon")
  if (blocked) return blocked
  const userId = await memberFrom(request)
  if (userId instanceof Response) return userId

  const limit = dailyLimit()
  const used = await usedToday(userId)
  return Response.json(
    { ready: tryOnReady(), dailyLimit: limit, used, remaining: limit > 0 ? Math.max(0, limit - used) : null },
    { headers: NO_STORE }
  )
}

export async function POST(request: Request) {
  const blocked = await blockedBy("app", "tryon")
  if (blocked) return blocked
  const userId = await memberFrom(request)
  if (userId instanceof Response) return userId
  if (!tryOnReady()) return error(503, "Virtual try-on isn't set up yet. Check back soon.")

  const form = await request.formData().catch(() => null)
  if (!form) return error(400, "Send the photos as a form upload.")
  const input = parseTryOnForm(form)
  if (typeof input === "string") return error(422, input)

  const remaining = await claimTryOn(userId)
  if (remaining === false) {
    return error(429, `You've used all ${dailyLimit()} try-ons for today. Come back tomorrow.`)
  }

  try {
    const image = await renderTryOn(input)
    return Response.json({ image, remaining }, { headers: NO_STORE })
  } catch (e) {
    await refundTryOn(userId)
    if (e instanceof TryOnError) return error(e.status, e.message)
    throw e
  }
}
