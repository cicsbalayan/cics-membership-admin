import { listMemberships } from "@/lib/admin-data"
import { sessionFromRequest } from "@/lib/session"

function cell(value: unknown) {
  const s = value instanceof Date ? value.toISOString() : String(value ?? "")
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Active members as CSV, for the council's records. Admins only. */
export async function GET(request: Request) {
  const session = await sessionFromRequest(request)
  if (session?.user.role !== "admin") {
    return new Response("Forbidden", { status: 403 })
  }

  const rows = await listMemberships({ status: "approved", limit: 10000 })
  const header = [
    "Member no.",
    "Full name",
    "SR code",
    "Email",
    "Program",
    "Year level",
    "Section",
    "Contact number",
    "Academic year",
    "Approved at",
  ]
  const lines = rows.map((r) =>
    [
      r.memberNo,
      r.fullName,
      r.srCode,
      r.email,
      r.program,
      r.yearLevel,
      r.section,
      r.contactNumber,
      r.academicYear,
      r.reviewedAt,
    ]
      .map(cell)
      .join(",")
  )
  const csv = [header.join(","), ...lines].join("\r\n")
  const date = new Date().toISOString().slice(0, 10)

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cics-members-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
