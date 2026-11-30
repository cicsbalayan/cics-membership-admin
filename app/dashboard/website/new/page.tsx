import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { SiteServiceForm } from "@/components/site-service-form"
import { PageHeader, Skeleton } from "@/components/ui"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "New website service" }

export default function NewWebsiteServicePage() {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/website" className="readout text-xs text-muted hover:text-cyan">
        ← Website services
      </Link>
      <PageHeader kicker="New website service" title="Add a service to the website" />
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <Form />
      </Suspense>
    </div>
  )
}

async function Form() {
  await requireAdmin()
  return <SiteServiceForm service={null} />
}
