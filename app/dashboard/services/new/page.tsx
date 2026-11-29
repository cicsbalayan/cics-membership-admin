import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { ServiceForm } from "@/components/service-form"
import { PageHeader, Skeleton } from "@/components/ui"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "New service" }

export default function NewServicePage() {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/services" className="readout text-xs text-muted hover:text-cyan">
        ← Services
      </Link>
      <PageHeader kicker="New service" title="Add a service" />
      <Suspense fallback={<Skeleton className="h-[40rem]" />}>
        <Form />
      </Suspense>
    </div>
  )
}

async function Form() {
  await requireAdmin()
  return <ServiceForm service={null} />
}
