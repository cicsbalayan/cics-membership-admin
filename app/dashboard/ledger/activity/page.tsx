import type { Metadata } from "next"
import { Suspense } from "react"

import { EmptyState, PageHeader, Skeleton } from "@/components/ui"
import { formatDate } from "@/lib/ledger/calendar"
import { formatPeso } from "@/lib/ledger/money"
import { recentActivity } from "@/lib/ledger/queries"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Ledger activity" }

export default function LedgerActivityPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Ledger" title="Activity" />
        <p className="text-sm text-pretty text-muted">
          Every change to the ledger and to admin accounts, newest first, including those made on
          C.L.E.A.R&apos;s old admin site. Entries can&apos;t be edited or removed.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ActivityList />
      </Suspense>
    </div>
  )
}

const WHEN = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  heldOn: "Starts on",
  endsOn: "Ends on",
  eventName: "Event",
  occurredOn: "Date",
  kind: "Type",
  category: "Category",
  description: "Description",
  amountCentavos: "Amount",
  counterparty: "Paid to / from",
  reference: "Reference",
  receiptUrl: "Receipt link",
  payerSrCodes: "Students who paid",
}

function show(key: string, value: unknown) {
  if (value === null || value === undefined || value === "") return "none"
  if (key === "amountCentavos") return formatPeso(Number(value))
  if (Array.isArray(value)) return value.length === 0 ? "none" : `${value.length} SR code${value.length === 1 ? "" : "s"}`
  if (key === "occurredOn" || key === "heldOn" || key === "endsOn") return formatDate(String(value))
  return String(value)
}

/** Which fields an edit changed, as "Amount: ₱1,000.00 → ₱1,200.00". */
function changes(before: unknown, after: unknown) {
  if (!before || !after || typeof before !== "object" || typeof after !== "object") return []
  const b = before as Record<string, unknown>
  const a = after as Record<string, unknown>
  return Object.keys(FIELD_LABEL)
    .filter((k) => String(b[k] ?? "") !== String(a[k] ?? ""))
    .map((k) => ({ label: FIELD_LABEL[k], from: show(k, b[k]), to: show(k, a[k]) }))
}

async function ActivityList() {
  await requireAdmin()
  const entries = await recentActivity(200)

  if (entries.length === 0) {
    return <EmptyState>No activity yet.</EmptyState>
  }

  return (
    <ol className="panel divide-y divide-line overflow-hidden">
      {entries.map((e) => {
        const diff = e.action === "update" || e.action === "update_event" ? changes(e.before, e.after) : []
        return (
          <li key={e.id} className="px-5 py-4">
            <p className="text-sm text-pretty">{e.summary}</p>
            <p className="mt-0.5 text-xs text-muted">
              {e.actorName}, <time dateTime={e.createdAt.toISOString()}>{WHEN.format(e.createdAt)}</time>
            </p>
            {diff.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1 rounded-[10px] border border-line bg-sunken px-3 py-2 text-[13px]">
                {diff.map((d) => (
                  <li key={d.label} className="text-ink">
                    <span className="text-muted">{d.label}:</span> {d.from} <span aria-label="changed to">→</span> {d.to}
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
