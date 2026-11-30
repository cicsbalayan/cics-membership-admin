import { errorResponse, printStudent } from "@/lib/print-api"
import { startUpload, uploadInput } from "@/lib/print-files"

/**
 * POST { name, mime, size } -> { file: { id, chunkSize, chunks, expiresAt } }
 *
 * Starts a print upload. The app then PUTs each piece to
 * /api/v1/print/files/:id/chunks/:idx and POSTs /complete. Files are
 * deleted an hour after this call.
 */
export async function POST(request: Request) {
  const who = await printStudent(request, { tidy: true })
  if ("response" in who) return who.response
  const parsed = uploadInput.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return errorResponse(422, parsed.error.issues[0]?.message ?? "Pick a file.")
  const result = await startUpload(who.userId, parsed.data)
  if (!result.ok) return errorResponse(result.status, result.error)
  return Response.json({ file: result.value }, { status: 201 })
}
