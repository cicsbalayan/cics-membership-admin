import type { Metadata } from "next"
import { Suspense } from "react"

import { MembershipTable } from "@/components/membership-table"
import { SearchBox } from "@/components/search-box"
import { PageHeader, Skeleton, buttonStyles } from "@/components/ui"
import { listMemberships } from "@/lib/admin-data"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Members" }

export default function MembersPage({
  searchParams,
}: PageProps<"/dashboard/members">) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Members" title="Active CICS members">
        <a href="/api/admin/members-csv" className={buttonStyles.outline}>
          Export CSV
        </a>
      </PageHeader>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Members searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Members({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard/members">["searchParams"]
}) {
  await requireAdmin()
  const params = await searchParams
  const q = typeof params.q === "string" ? params.q : undefined
  const rows = await listMemberships({ status: "approved", q, limit: 1000 })
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="font-mono text-text">{rows.length}</span>{" "}
          {q ? "matching" : "active"} member{rows.length === 1 ? "" : "s"}
        </p>
        <SearchBox
          action="/dashboard/members"
          defaultValue={q}
          placeholder="Search name, SR code or member no."
        />
      </div>
      <MembershipTable rows={rows} variant="members" />
    </>
  )
}
