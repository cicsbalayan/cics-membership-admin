import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { DeleteSiteServiceButton } from "@/components/delete-site-service-button"
import { StatusChip } from "@/components/service-badges"
import { SiteServiceForm } from "@/components/site-service-form"
import { PageHeader, Skeleton } from "@/components/ui"
import { getSiteService } from "@/lib/site-services"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Website service" }

export default function WebsiteServicePage({
  params,
  searchParams,
}: PageProps<"/dashboard/website/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/website" className="eyebrow text-xs text-muted hover:text-navy">
        ← Website services
      </Link>
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Detail({
  params,
  searchParams,
}: Pick<PageProps<"/dashboard/website/[id]">, "params" | "searchParams">) {
  await requireAdmin()
  const [{ id }, query] = await Promise.all([params, searchParams])
  const service = await getSiteService(id)
  if (!service) notFound()

  return (
    <div className="flex flex-col gap-8">
      <PageHeader kicker="Website service" title={service.title}>
        <DeleteSiteServiceButton id={service.id} />
      </PageHeader>
      <span>
        <StatusChip status={service.status} label={service.status === "paused" ? "Coming soon" : undefined} />
      </span>
      <SiteServiceForm key={service.updatedAt.toISOString()} service={service} saved={query.saved === "1"} />
    </div>
  )
}
