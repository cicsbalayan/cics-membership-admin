import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { z } from "zod"

import { EventForm } from "@/components/ledger/event-form"
import { PageHeader, Panel, Skeleton } from "@/components/ui"
import { currentAcademicYear, yearRange } from "@/lib/ledger/calendar"
import { getEvent } from "@/lib/ledger/queries"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Edit event" }

export default function EditLedgerEventPage({ params }: PageProps<"/dashboard/ledger/events/[id]">) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <PageHeader kicker="Ledger" title="Edit event" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <EditEvent params={params} />
      </Suspense>
    </div>
  )
}

async function EditEvent({ params }: { params: PageProps<"/dashboard/ledger/events/[id]">["params"] }) {
  await requireAdmin()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const row = await getEvent(id)
  if (!row) notFound()

  return (
    <Panel>
      <EventForm
        maxDate={yearRange(currentAcademicYear()).to}
        cancelHref={`/dashboard/ledger/events?year=${row.academicYear}`}
        defaults={{
          id: row.id,
          name: row.name,
          heldOn: row.heldOn,
          endsOn: row.endsOn ?? "",
          description: row.description ?? "",
        }}
      />
    </Panel>
  )
}
