import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { ServiceBadges } from "@/components/service-badges"
import { EmptyState, Panel, PageHeader, Skeleton, buttonStyles } from "@/components/ui"
import { getFlags } from "@/lib/flags"
import { listServices } from "@/lib/service-admin"
import { requireAdmin } from "@/lib/session"
import { cn, formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "Services" }

export default function ServicesPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Services" title="Member services">
          <Link href="/dashboard/services/new" className={buttonStyles.primary}>
            New service
          </Link>
        </PageHeader>
        <p className="max-w-3xl text-sm text-muted">
          What students find on the app&apos;s Services tab: perks, links and request desks.
          Members-only services are listed for everyone so students see what membership
          unlocks, but only approved members can open them.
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
  const [services, flags] = await Promise.all([listServices(), getFlags()])

  return (
    <div className="flex flex-col gap-4">
      {!flags.services.enabled && (
        <p className="rounded-md border border-amber/40 bg-amber-tint px-4 py-3 text-sm text-amber">
          The Services switch is off, so the app hides all of these.{" "}
          <Link href="/dashboard/flags" className="underline">
            Feature flags
          </Link>
        </p>
      )}
      {services.length === 0 ? (
        <EmptyState>
          No services yet. Create one, for example free printing for members, a reviewer
          library link, or an equipment borrowing desk.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {services.map((s) => (
            <li key={s.id}>
              <Link href={`/dashboard/services/${s.id}`} className="block">
                <Panel className="flex h-full flex-col gap-2 transition-colors hover:border-navy/50">
                  <ServiceBadges status={s.status} audience={s.audience} kind={s.kind} pricing={s.pricing} links={s.links} />
                  <h2 className="text-lg font-semibold break-words">{s.title}</h2>
                  <p className="text-sm break-words text-muted">{s.summary}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                    <span>Updated {formatDateTime(s.updatedAt)}</span>
                    {s.kind === "request" && (
                      <span className={cn(s.openRequests > 0 && "font-semibold text-navy")}>
                        {s.openRequests} open · {s.totalRequests} total
                      </span>
                    )}
                  </div>
                </Panel>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
