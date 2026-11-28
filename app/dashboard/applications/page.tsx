import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { MembershipTable } from "@/components/membership-table"
import { SearchBox } from "@/components/search-box"
import { PageHeader, Skeleton } from "@/components/ui"
import { listMemberships, parseStatus, type StatusFilter } from "@/lib/admin-data"
import { requireAdmin } from "@/lib/session"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Applications" }

const tabs: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
]

export default function ApplicationsPage({
  searchParams,
}: PageProps<"/dashboard/applications">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Applications" title="Membership applications" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Applications searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Applications({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard/applications">["searchParams"]
}) {
  await requireAdmin()
  const params = await searchParams
  const status = parseStatus(params.status, "pending")
  const q = typeof params.q === "string" ? params.q : undefined
  const rows = await listMemberships({ status, q })

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Status" className="flex gap-1 rounded-lg border border-line bg-panel p-1">
          {tabs.map((tab) => (
            <Link
              key={tab.value}
              href={{ pathname: "/dashboard/applications", query: { status: tab.value, ...(q ? { q } : {}) } }}
              aria-current={status === tab.value ? "page" : undefined}
              className={cn(
                "readout rounded-md px-3 py-1.5 text-xs transition-colors",
                status === tab.value ? "bg-cyan text-[#031018]" : "text-muted hover:text-text"
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <SearchBox
          action="/dashboard/applications"
          defaultValue={q}
          hidden={{ status }}
          placeholder="Search name, SR code or email"
        />
      </div>
      <MembershipTable rows={rows} variant="applications" />
    </>
  )
}
