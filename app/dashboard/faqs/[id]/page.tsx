import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { FaqForm } from "@/components/faq-form"
import { PageHeader, Skeleton } from "@/components/ui"
import { getFaq, listFaqs } from "@/lib/faqs"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Question" }

export default function FaqPage({ params, searchParams }: PageProps<"/dashboard/faqs/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/faqs" className="eyebrow text-xs text-muted hover:text-navy">
        ← FAQs
      </Link>
      <Suspense fallback={<Skeleton className="h-[28rem]" />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Detail({
  params,
  searchParams,
}: Pick<PageProps<"/dashboard/faqs/[id]">, "params" | "searchParams">) {
  await requireAdmin()
  const [{ id }, query] = await Promise.all([params, searchParams])
  const [faq, all] = await Promise.all([getFaq(id), listFaqs()])
  if (!faq) notFound()
  const categories = [...new Set(all.map((f) => f.category).filter(Boolean))]
  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Question" title={faq.question} />
      <FaqForm key={faq.updatedAt.toISOString()} faq={faq} categories={categories} saved={query.saved === "1"} />
    </div>
  )
}
