import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { one } from "@/lib/ledger/params"
import { Notice } from "@/components/ledger/notice"
import { PeriodPicker } from "@/components/ledger/period-picker"
import { TransactionList } from "@/components/ledger/transaction-list"
import { PageHeader, Skeleton, buttonStyles } from "@/components/ui"
import { clearLedgerUrl } from "@/lib/clear-payments"
import {
  FIRST_ACADEMIC_YEAR,
  TERM_LABEL,
  academicYears,
  ayLabel,
  currentAcademicYear,
  formatDate,
  parseTerm,
  parseYear,
  termOf,
  termRange,
  todayInManila,
} from "@/lib/ledger/calendar"
import { formatPeso } from "@/lib/ledger/money"
import { listTransactions, periodSummary } from "@/lib/ledger/queries"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Ledger" }

const SAVED: Record<string, string> = {
  added: "Transaction added. It's on the public ledger now.",
  updated: "Changes saved. The public ledger shows the update.",
  deleted: "Transaction deleted. The deletion is kept in Activity.",
}

export default function LedgerPage({ searchParams }: PageProps<"/dashboard/ledger">) {
  const publicUrl = clearLedgerUrl()
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Ledger" title="Transactions">
          {publicUrl && (
            <a href={publicUrl} target="_blank" rel="noreferrer" className={buttonStyles.outline}>
              View public ledger
            </a>
          )}
        </PageHeader>
        <p className="max-w-3xl text-sm text-muted">
          Every peso the council collects and spends. What you record here is public on Project
          C.L.E.A.R right away; SR codes of students who paid stay private.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Ledger searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Ledger({ searchParams }: { searchParams: PageProps<"/dashboard/ledger">["searchParams"] }) {
  await requireAdmin()
  const sp = await searchParams

  const today = todayInManila()
  const current = currentAcademicYear()
  const year = Math.min(parseYear(one(sp.year), current), current)
  const parsedTerm = parseTerm(one(sp.term))
  const term = parsedTerm !== "all" ? parsedTerm : year === current ? termOf(today) : "first"
  const range = termRange(year, term)
  const started = range.from <= today

  const [summary, rows] = await Promise.all([
    periodSummary({ year, term }),
    listTransactions({ year, term }),
  ])
  const saved = SAVED[one(sp.saved) ?? ""]
  const label = `${TERM_LABEL[term].toLowerCase()} of ${ayLabel(year)}`

  return (
    <div className="flex flex-col gap-5">
      {saved && <Notice>{saved}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker
          basePath="/dashboard/ledger"
          years={academicYears(FIRST_ACADEMIC_YEAR)}
          year={year}
          term={term}
          allowAll={false}
        />
        {started ? (
          <Link href={`/dashboard/ledger/new?year=${year}&term=${term}`} className={buttonStyles.primary}>
            Add transaction
          </Link>
        ) : (
          <p className="max-w-64 text-sm text-muted">
            {TERM_LABEL[term]} starts {formatDate(range.from, "long")}. Add transactions once it
            begins.
          </p>
        )}
      </div>

      <section aria-label={`Totals for the ${label}`} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            ["Carried over", summary.opening, "text-ink"],
            ["Collected", summary.collected, "text-green"],
            ["Spent", summary.spent, "text-red"],
            [summary.closing < 0 ? "Deficit" : "Balance", Math.abs(summary.closing), summary.closing < 0 ? "text-red" : "text-navy"],
          ] as const
        ).map(([name, value, tone]) => (
          <div key={name} className="panel px-4 py-3.5">
            <p className="eyebrow text-[10.5px] text-muted">{name}</p>
            <p className={`mt-1 font-mono text-lg font-semibold tabular-nums ${tone}`}>{formatPeso(value)}</p>
          </div>
        ))}
      </section>

      <TransactionList
        rows={rows}
        emptyText={
          started
            ? `Nothing recorded for the ${label} yet. Add the first transaction.`
            : `The ${label} hasn't started yet.`
        }
      />
    </div>
  )
}
