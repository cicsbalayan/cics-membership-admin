import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { DeleteEventButton } from "@/components/ledger/delete-buttons"
import { EventForm } from "@/components/ledger/event-form"
import { Notice } from "@/components/ledger/notice"
import { PeriodPicker } from "@/components/ledger/period-picker"
import { EmptyState, PageHeader, Panel, Skeleton, buttonStyles } from "@/components/ui"
import {
  FIRST_ACADEMIC_YEAR,
  academicYears,
  ayLabel,
  currentAcademicYear,
  formatDate,
  parseTerm,
  parseYear,
  todayInManila,
  yearRange,
} from "@/lib/ledger/calendar"
import { formatPeso } from "@/lib/ledger/money"
import { one } from "@/lib/ledger/params"
import { eventsForPeriod } from "@/lib/ledger/queries"
import { requireAdmin } from "@/lib/session"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Ledger events" }

const SAVED: Record<string, string> = {
  added: "Event added. Tag transactions with it from the transaction form.",
  updated: "Event saved.",
  deleted: "Event deleted. Its transactions are still in the ledger.",
}

export default function LedgerEventsPage({ searchParams }: PageProps<"/dashboard/ledger/events">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Ledger" title="Events" />
        <p className="max-w-3xl text-sm text-muted">
          Tag collections and expenses with an event so students can see what each one cost on
          C.L.E.A.R&apos;s Events tab.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Events searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Events({ searchParams }: { searchParams: PageProps<"/dashboard/ledger/events">["searchParams"] }) {
  await requireAdmin()
  const sp = await searchParams

  const current = currentAcademicYear()
  const year = Math.min(parseYear(one(sp.year), current), current)
  const term = parseTerm(one(sp.term))
  const events = await eventsForPeriod({ year, term })
  const saved = SAVED[one(sp.saved) ?? ""]

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section className="flex min-w-0 flex-col gap-4">
        {saved && <Notice>{saved}</Notice>}
        <PeriodPicker
          basePath="/dashboard/ledger/events"
          years={academicYears(FIRST_ACADEMIC_YEAR)}
          year={year}
          term={term}
        />
        {events.length === 0 ? (
          <EmptyState>
            No events in {ayLabel(year)}
            {term === "all" ? "" : " for this semester"} yet. Add one with the form.
          </EmptyState>
        ) : (
          <ul className="panel divide-y divide-line overflow-hidden">
            {events.map((e) => (
              <li key={e.id} className="flex flex-col gap-2 px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="text-sm font-semibold">{e.name}</p>
                  <p className="font-mono text-sm font-semibold tabular-nums">
                    <span className="sr-only">Spent </span>
                    {formatPeso(e.spent)}
                  </p>
                </div>
                <p className="flex flex-wrap gap-x-3 text-xs text-muted">
                  <span>
                    {formatDate(e.heldOn)}
                    {e.endsOn && e.endsOn !== e.heldOn ? ` to ${formatDate(e.endsOn)}` : ""}
                  </span>
                  <span>{e.count === 1 ? "1 transaction" : `${e.count} transactions`}</span>
                  {e.collected > 0 && <span>Collected {formatPeso(e.collected)}</span>}
                </p>
                <div className="flex gap-2">
                  <Link href={`/dashboard/ledger/events/${e.id}`} className={cn(buttonStyles.outline, "h-8 px-3 text-[13px]")}>
                    Edit
                  </Link>
                  <DeleteEventButton id={e.id} name={e.name} count={e.count} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Panel>
        <h2 className="eyebrow mb-4 text-[11px] text-muted">Add an event</h2>
        <EventForm
          maxDate={yearRange(current).to}
          defaults={{ name: "", heldOn: todayInManila(), endsOn: "", description: "" }}
        />
      </Panel>
    </div>
  )
}
