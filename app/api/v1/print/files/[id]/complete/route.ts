import { errorResponse, printStudent } from "@/lib/print-api"
import { finishUpload } from "@/lib/print-files"

/** POST -> { file: { id, name, size, pages, expiresAt } } once every piece is in. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/print/files/[id]/complete">
) {
  const who = await printStudent(request)
  if ("response" in who) return who.response
  const { id } = await ctx.params
  const result = await finishUpload(who.userId, id)
  if (!result.ok) return errorResponse(result.status, result.error)
  return Response.json({ file: result.value })
}
