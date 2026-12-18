import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { z } from "zod"

import { TransactionForm } from "@/components/ledger/transaction-form"
import { PageHeader, Skeleton } from "@/components/ui"
import { FIRST_ACADEMIC_YEAR, academicYears, todayInManila } from "@/lib/ledger/calendar"
import { centavosToInput } from "@/lib/ledger/money"
import { eventOptions, getTransaction } from "@/lib/ledger/queries"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Edit transaction" }

export default function EditTransactionPage({ params }: PageProps<"/dashboard/ledger/[id]">) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader kicker="Ledger" title="Edit transaction" />
      <Suspense fallback={<Skeleton className="h-[36rem]" />}>
        <EditTransaction params={params} />
      </Suspense>
    </div>
  )
}

async function EditTransaction({ params }: { params: PageProps<"/dashboard/ledger/[id]">["params"] }) {
  await requireAdmin()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const [row, events] = await Promise.all([getTransaction(id), eventOptions()])
  if (!row) notFound()

  return (
    <TransactionForm
      years={academicYears(FIRST_ACADEMIC_YEAR)}
      today={todayInManila()}
      events={events}
      defaults={{
        id: row.id,
        year: row.academicYear,
        term: row.term,
        occurredOn: row.occurredOn,
        kind: row.kind,
        category: row.category,
        description: row.description,
        amount: centavosToInput(row.amountCentavos),
        counterparty: row.counterparty ?? "",
        reference: row.reference ?? "",
        receiptUrl: row.receiptUrl ?? "",
        eventId: row.eventId ?? "",
        payers: row.payerSrCodes.join("\n"),
      }}
    />
  )
}
