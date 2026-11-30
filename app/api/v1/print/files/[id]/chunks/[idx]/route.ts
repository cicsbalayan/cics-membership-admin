import { errorResponse, printStudent } from "@/lib/print-api"
import { putChunk } from "@/lib/print-files"
import { PRINT_CHUNK_BYTES } from "@/lib/print-info"

/** PUT raw bytes -> 204: one piece of an upload, at most 1 MB. */
export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/v1/print/files/[id]/chunks/[idx]">
) {
  const who = await printStudent(request)
  if ("response" in who) return who.response
  const { id, idx } = await ctx.params
  const length = Number(request.headers.get("content-length") ?? 0)
  if (length > PRINT_CHUNK_BYTES) return errorResponse(413, "That piece of the file is too big.")
  const data = new Uint8Array(await request.arrayBuffer())
  const result = await putChunk(who.userId, id, Number(idx), data)
  if (!result.ok) return errorResponse(result.status, result.error)
  return new Response(null, { status: 204 })
}
