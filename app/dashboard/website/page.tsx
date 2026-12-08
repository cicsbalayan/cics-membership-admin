import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { StatusChip } from "@/components/service-badges"
import { EmptyState, Panel, PageHeader, Skeleton, buttonStyles } from "@/components/ui"
import { WEBSITE_URL, siteIconLabels, type SiteIcon } from "@/lib/site-service-info"
import { listSiteServices } from "@/lib/site-services"
import { requireAdmin } from "@/lib/session"
import { formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "Website services" }

export default function WebsiteServicesPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Website" title="Website services">
          <div className="flex flex-wrap gap-2">
            <a href={`${WEBSITE_URL}/#services`} target="_blank" rel="noreferrer" className={buttonStyles.outline}>
              View website
            </a>
            <Link href="/dashboard/website/new" className={buttonStyles.primary}>
              New service
            </Link>
          </div>
        </PageHeader>
        <p className="max-w-3xl text-sm text-muted">
          The Student services list on the CICS website. Live services show with an Open link,
          Coming soon ones show without a link, and Hidden ones aren&apos;t listed. The website
          picks up changes within a minute, with no code change or redeploy.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-80" />}>
        <List />
      </Suspense>
    </div>
  )
}

async function List() {
  await requireAdmin()
  const services = await listSiteServices()

  if (services.length === 0) {
    return (
      <EmptyState>
        No website services yet. Add one, for example a link to a council web tool, and set it
        to Live to show it on the website.
      </EmptyState>
    )
  }
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {services.map((s) => (
        <li key={s.id}>
          <Link href={`/dashboard/website/${s.id}`} className="block h-full">
            <Panel className="flex h-full flex-col gap-2 transition-colors hover:border-navy/50">
              <span className="flex flex-wrap items-center gap-1.5">
                <StatusChip status={s.status} label={s.status === "paused" ? "Coming soon" : undefined} />
                <span className="eyebrow rounded border border-line-strong px-1.5 py-0.5 text-[10px] text-muted">
                  {siteIconLabels[s.icon as SiteIcon] ?? s.icon}
                </span>
              </span>
              <h2 className="text-lg font-semibold break-words">{s.title}</h2>
              <p className="text-sm break-words text-muted">{s.description}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                <span className="min-w-0 truncate font-mono">{s.url ?? "No link"}</span>
                <span>Updated {formatDateTime(s.updatedAt)}</span>
              </div>
            </Panel>
          </Link>
        </li>
      ))}
    </ul>
  )
}
