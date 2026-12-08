import { getFlags } from "@/lib/flags"

/**
 * GET -> { flags: { app, signUps, applications, services, study, tryon } }, each
 * { enabled, message }.
 *
 * Public and served from the cache like the notification stamp, so phones
 * can check it on every launch without waking the database. Flipping a
 * switch on the Feature flags page refreshes it right away.
 */
export async function GET() {
  return Response.json({ flags: await getFlags() })
}
