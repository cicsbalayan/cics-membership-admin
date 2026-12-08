import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { FaqForm } from "@/components/faq-form"
import { PageHeader, Skeleton } from "@/components/ui"
import { listFaqs } from "@/lib/faqs"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "New question" }

export default function NewFaqPage() {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/faqs" className="eyebrow text-xs text-muted hover:text-navy">
        ← FAQs
      </Link>
      <PageHeader kicker="New question" title="Add a question" />
      <Suspense fallback={<Skeleton className="h-[28rem]" />}>
        <Form />
      </Suspense>
    </div>
  )
}

async function Form() {
  await requireAdmin()
  const categories = [...new Set((await listFaqs()).map((f) => f.category).filter(Boolean))]
  return <FaqForm faq={null} categories={categories} />
}
