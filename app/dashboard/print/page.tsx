import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { PriceCalculator } from "@/components/print/price-calculator"
import { PrintStatus, fileLifeLabel } from "@/components/print/print-status"
import { EmptyState, Panel, PageHeader, Skeleton } from "@/components/ui"
import { listPrintDesks, listPrintJobs, printJobCounts, type PrintJobRow } from "@/lib/print-admin"
import { effectiveStatus } from "@/lib/print-jobs"
import { peso } from "@/lib/service-info"
import { requireAdmin } from "@/lib/session"
import { cn, formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "Print jobs" }

export default function PrintJobsPage({ searchParams }: PageProps<"/dashboard/print">) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Print desk" title="Print jobs" />
        <p className="max-w-3xl text-sm text-muted">
          Files students send from a Print desk service in the app, with the price worked out from
          the desk&apos;s price list. Files are deleted an hour after upload, so open and print them
          soon. Jobs nobody started by then expire and the student is told to send them again.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Jobs searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Jobs({ searchParams }: Pick<PageProps<"/dashboard/print">, "searchParams">) {
  await requireAdmin()
  const view = (await searchParams).view === "history" ? "history" : "active"
  const [jobs, counts, desks] = await Promise.all([listPrintJobs(view), printJobCounts(), listPrintDesks()])
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      className={cn(
        "rounded-md px-3 py-1.5 text-sm font-medium",
        on ? "bg-navy/10 text-ink ring-1 ring-navy/40" : "text-muted hover:text-ink"
      )}
    >
      {label}
    </Link>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {tab("/dashboard/print", "In progress", view === "active")}
          {tab("/dashboard/print?view=history", "History", view === "history")}
          <span className="ml-auto text-xs text-muted">
            {counts.sent ?? 0} waiting · {counts.printing ?? 0} printing · {counts.ready ?? 0} for pickup
          </span>
        </div>
        {jobs.length === 0 ? (
          <EmptyState>
            {view === "active"
              ? desks.length === 0
                ? "No print desk yet. Add a service of type Print desk with a price list on the Services page."
                : "Nothing to print right now. New jobs from the app show up here."
              : "No finished jobs yet."}
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {jobs.map((row) => (
              <li key={row.job.id}>
                <JobCard row={row} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <aside className="flex flex-col gap-4">
        <PriceCalculator desks={desks} />
      </aside>
    </div>
  )
}

function JobCard({ row }: { row: PrintJobRow }) {
  const j = row.job
  const status = effectiveStatus(j)
  const available = !!j.fileId && j.fileExpiresAt > new Date()
  return (
    <Link href={`/dashboard/print/${j.id}`} className="block">
      <Panel className="flex flex-col gap-2 transition-colors hover:border-navy/50">
        <div className="flex flex-wrap items-center gap-2">
          <PrintStatus status={status} />
          <span className="font-semibold">{row.studentName}</span>
          <span className="text-xs text-muted">
            {row.srCode ? <span className="font-mono">{row.srCode}</span> : row.studentEmail}
            {j.member ? " · member" : " · not a member"}
          </span>
          <span className="ml-auto font-mono text-lg font-semibold tabular-nums">{peso(j.total)}</span>
        </div>
        <p className="truncate text-sm">{j.fileName}</p>
        <p className="text-xs text-muted">
          {j.option} · {j.pages} {j.pages === 1 ? "page" : "pages"}
          {j.pageRange ? ` (${j.pageRange})` : ""} × {j.copies} {j.copies === 1 ? "copy" : "copies"} ·{" "}
          {row.deskTitle}
        </p>
        <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
          <span>Sent {formatDateTime(j.createdAt)}</span>
          <span className={cn(available && status === "sent" && "text-amber")}>
            {fileLifeLabel(j.fileExpiresAt, available)}
          </span>
        </div>
      </Panel>
    </Link>
  )
}
