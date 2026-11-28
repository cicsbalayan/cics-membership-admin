import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import {
  EmptyState,
  Hud,
  PageHeader,
  Readout,
  Skeleton,
  StatusBadge,
  buttonStyles,
} from "@/components/ui"
import { currentAcademicYear } from "@/lib/academic-year"
import { getStats, listMemberships } from "@/lib/admin-data"
import { requireAdmin } from "@/lib/session"
import { cn, formatDateTime, yearLevelLabel } from "@/lib/utils"

export const metadata: Metadata = { title: "Overview" }

export default function OverviewPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader kicker="Overview" title="Membership at a glance" />
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
    </div>
  )
}

async function Overview() {
  await requireAdmin()
  const [stats, pending] = await Promise.all([
    getStats(),
    listMemberships({ status: "pending", limit: 6 }),
  ])
  const maxYear = Math.max(1, ...stats.years)

  const tiles = [
    { label: "Active members", value: stats.status.approved, tone: "text-mint" },
    { label: "Pending review", value: stats.status.pending, tone: "text-amber" },
    { label: "Rejected", value: stats.status.rejected, tone: "text-rose" },
    { label: "Student accounts", value: stats.accounts, tone: "text-cyan" },
  ]

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Hud key={tile.label} className="p-4 sm:p-5">
            <Readout>{tile.label}</Readout>
            <p className={cn("mt-2 font-mono text-4xl font-semibold tabular-nums", tile.tone)}>
              {String(tile.value).padStart(2, "0")}
            </p>
          </Hud>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Hud>
          <div className="flex items-center justify-between gap-3">
            <Readout>Waiting for review</Readout>
            <Link
              href="/dashboard/applications?status=pending"
              className="text-sm font-medium text-cyan hover:underline"
            >
              View all
            </Link>
          </div>
          {pending.length === 0 ? (
            <div className="mt-4">
              <EmptyState>No applications are waiting. You&apos;re all caught up.</EmptyState>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {pending.map((row) => (
                <li key={row.id} className="flex items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{row.fullName}</p>
                    <p className="truncate text-xs text-muted">
                      <span className="font-mono">{row.srCode}</span> ·{" "}
                      {row.program} {row.yearLevel}-{row.section} ·{" "}
                      {formatDateTime(row.submittedAt)}
                    </p>
                  </div>
                  <StatusBadge status={row.status} />
                  <Link
                    href={`/dashboard/applications/${row.id}`}
                    className={cn(buttonStyles.outline, "h-8 px-3 text-xs")}
                  >
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Hud>

        <Hud>
          <Readout>Members by year level</Readout>
          <p className="mt-1 text-xs text-muted">AY {currentAcademicYear()}</p>
          <ul className="mt-5 flex flex-col gap-4">
            {stats.years.map((n, i) => (
              <li key={i}>
                <div className="flex justify-between text-sm">
                  <span>{yearLevelLabel(i + 1)}</span>
                  <span className="font-mono tabular-nums text-muted">{n}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cobalt to-cyan shadow-[0_0_12px_var(--cyan)]"
                    style={{ width: `${(n / maxYear) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Hud>
      </div>
    </>
  )
}

function OverviewSkeleton() {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </>
  )
}
