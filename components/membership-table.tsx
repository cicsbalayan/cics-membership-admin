import Link from "next/link"

import { EmptyState, StatusBadge } from "@/components/ui"
import type { MembershipRow } from "@/lib/admin-data"
import { formatDate } from "@/lib/utils"

/** Applications and members share one table; members show their number. */
export function MembershipTable({
  rows,
  variant,
}: {
  rows: MembershipRow[]
  variant: "applications" | "members"
}) {
  if (rows.length === 0) {
    return <EmptyState>Nothing matches yet.</EmptyState>
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-white/[0.03]">
          <tr className="readout text-[11px] text-muted">
            {variant === "members" && <th className="px-4 py-3 font-semibold">Member no.</th>}
            <th className="px-4 py-3 font-semibold">Name</th>
            <th className="px-4 py-3 font-semibold">SR code</th>
            <th className="px-4 py-3 font-semibold">Year &amp; section</th>
            <th className="px-4 py-3 font-semibold">
              {variant === "members" ? "Approved" : "Submitted"}
            </th>
            {variant === "applications" && <th className="px-4 py-3 font-semibold">Status</th>}
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-cyan/[0.04]">
              {variant === "members" && (
                <td className="px-4 py-3 font-mono text-cyan">{row.memberNo}</td>
              )}
              <td className="px-4 py-3">
                <p className="font-semibold">{row.fullName}</p>
                <p className="text-xs text-muted">{row.email}</p>
              </td>
              <td className="px-4 py-3 font-mono">{row.srCode}</td>
              <td className="px-4 py-3">
                {row.program} {row.yearLevel}-{row.section}
              </td>
              <td className="px-4 py-3 text-muted">
                {formatDate(
                  variant === "members" && row.reviewedAt ? row.reviewedAt : row.submittedAt
                )}
              </td>
              {variant === "applications" && (
                <td className="px-4 py-3">
                  <StatusBadge status={row.status} />
                </td>
              )}
              <td className="px-4 py-3 text-right">
                <Link
                  href={`/dashboard/applications/${row.id}`}
                  className="text-sm font-medium text-cyan hover:underline"
                >
                  {row.status === "pending" ? "Review" : "Open"}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
