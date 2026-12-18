import type { Metadata } from "next"
import { Suspense } from "react"

import { TransactionForm } from "@/components/ledger/transaction-form"
import { PageHeader, Skeleton } from "@/components/ui"
import {
  FIRST_ACADEMIC_YEAR,
  academicYears,
  currentAcademicYear,
  parseTerm,
  parseYear,
  termOf,
  termRange,
  todayInManila,
} from "@/lib/ledger/calendar"
import { CATEGORIES } from "@/lib/ledger/money"
import { one } from "@/lib/ledger/params"
import { eventOptions } from "@/lib/ledger/queries"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Add a transaction" }

export default function NewTransactionPage({ searchParams }: PageProps<"/dashboard/ledger/new">) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader kicker="Ledger" title="Add a transaction" />
      <Suspense fallback={<Skeleton className="h-[36rem]" />}>
        <NewTransaction searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function NewTransaction({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard/ledger/new">["searchParams"]
}) {
  await requireAdmin()
  const sp = await searchParams

  const today = todayInManila()
  const current = currentAcademicYear()
  const year = Math.min(parseYear(one(sp.year), current), current)
  const parsed = parseTerm(one(sp.term))
  const term = parsed === "all" ? termOf(today) : parsed
  const { from, to } = termRange(year, term)
  const occurredOn = today < from ? from : today > to ? to : today
  const events = await eventOptions()

  return (
    <TransactionForm
      years={academicYears(FIRST_ACADEMIC_YEAR)}
      today={today}
      events={events}
      defaults={{
        year,
        term,
        occurredOn,
        kind: "expense",
        category: CATEGORIES.expense[0],
        description: "",
        amount: "",
        counterparty: "",
        reference: "",
        receiptUrl: "",
        eventId: one(sp.event) ?? "",
        payers: "",
      }}
    />
  )
}
