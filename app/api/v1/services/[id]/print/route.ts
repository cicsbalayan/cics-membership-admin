import { errorResponse, printStudent } from "@/lib/print-api"
import { printInput, sendPrintJob } from "@/lib/print-jobs"

/**
 * POST { fileId, option, copies, pageRange, note } -> { job }
 *
 * Sends an uploaded file to this print desk. The price is worked out here
 * from the desk's price list and the student's membership, the same way
 * the app previews it.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/services/[id]/print">) {
  const who = await printStudent(request, { tidy: true })
  if ("response" in who) return who.response
  const parsed = printInput.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return errorResponse(422, parsed.error.issues[0]?.message ?? "Check the print options.")
  const { id } = await ctx.params
  const result = await sendPrintJob(who.userId, id, parsed.data)
  if (!result.ok) return errorResponse(result.status, result.error)
  return Response.json({ job: result.job }, { status: 201 })
}
