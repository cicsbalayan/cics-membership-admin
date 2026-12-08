import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { EmptyState, Panel, PageHeader, Skeleton, buttonStyles } from "@/components/ui"
import { listFaqs } from "@/lib/faqs"
import { requireAdmin } from "@/lib/session"
import { cn, formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "FAQs" }

export default function FaqsPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Help" title="FAQs">
          <Link href="/dashboard/faqs/new" className={buttonStyles.primary}>
            New question
          </Link>
        </PageHeader>
        <p className="max-w-3xl text-sm text-muted">
          Questions and answers on the app&apos;s Help &amp; FAQs screen (Profile → Help &amp; FAQs).
          Students see published ones grouped by category; drafts stay here.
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
  const faqs = await listFaqs()
  if (faqs.length === 0) {
    return (
      <EmptyState>
        No questions yet. Start with what students ask most, like the membership fee, how long
        approval takes, or how to use the print desk.
      </EmptyState>
    )
  }
  return (
    <ul className="flex flex-col gap-3">
      {faqs.map((f) => (
        <li key={f.id}>
          <Link href={`/dashboard/faqs/${f.id}`} className="block">
            <Panel className="flex flex-col gap-2 transition-colors hover:border-navy/50">
              <span className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    "eyebrow rounded border px-1.5 py-0.5 text-[10px]",
                    f.published ? "border-green/40 bg-green-tint text-green" : "border-line-strong text-muted"
                  )}
                >
                  {f.published ? "Published" : "Draft"}
                </span>
                <span className="eyebrow rounded border border-line-strong px-1.5 py-0.5 text-[10px] text-muted">
                  {f.category || "General"}
                </span>
                <span className="ml-auto text-xs text-muted">#{f.position}</span>
              </span>
              <h2 className="font-semibold break-words">{f.question}</h2>
              <p className="line-clamp-2 text-sm break-words text-muted">{f.answer}</p>
              <p className="text-xs text-muted">Updated {formatDateTime(f.updatedAt)}</p>
            </Panel>
          </Link>
        </li>
      ))}
    </ul>
  )
}
