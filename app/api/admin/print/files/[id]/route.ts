import { readChunk } from "@/lib/print-files"
import { sessionFromRequest } from "@/lib/session"

/**
 * GET ?part=n -> one piece of a print file, for the console's download
 * button, which joins the pieces in the browser (Vercel caps responses at
 * 4.5 MB). Headers say how many pieces there are. Admins only; nothing is
 * served once the file is an hour old.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/admin/print/files/[id]">) {
  const session = await sessionFromRequest(request)
  if (session?.user.role !== "admin") return new Response("Forbidden", { status: 403 })
  const { id } = await ctx.params
  const part = Number(new URL(request.url).searchParams.get("part") ?? 0)
  const chunk = await readChunk(id, part)
  if (!chunk) return new Response("This file expired or doesn't exist.", { status: 404 })
  return new Response(new Uint8Array(chunk.data), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-File-Chunks": String(chunk.chunks),
      "X-File-Size": String(chunk.size),
      "X-File-Type": chunk.mime,
      "X-File-Name": encodeURIComponent(chunk.name),
    },
  })
}
