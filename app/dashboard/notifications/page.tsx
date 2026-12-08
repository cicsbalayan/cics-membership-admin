import type { Metadata } from "next"
import { Suspense } from "react"

import { DeleteNotificationButton } from "@/components/delete-notification-button"
import { NotificationComposer } from "@/components/notification-composer"
import { EmptyState, Panel, PageHeader, Skeleton } from "@/components/ui"
import { audienceLabels, kindLabels } from "@/lib/notification-labels"
import { listSent, listStudents, type SentNotification } from "@/lib/notifications"
import { requireAdmin } from "@/lib/session"
import { formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "Notifications" }

export default function NotificationsPage({
  searchParams,
}: PageProps<"/dashboard/notifications">) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader kicker="Notifications" title="Notify students" />
      <Suspense fallback={<Skeleton className="h-[34rem]" />}>
        <Composer searchParams={searchParams} />
      </Suspense>
      <section className="flex flex-col gap-4">
        <h2 className="eyebrow text-xs text-navy">Sent</h2>
        <Suspense fallback={<Skeleton className="h-64" />}>
          <History />
        </Suspense>
      </section>
    </div>
  )
}

async function Composer({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard/notifications">["searchParams"]
}) {
  await requireAdmin()
  const [students, params] = await Promise.all([listStudents(), searchParams])
  // ?to=<userId>[,<userId>…] preselects students, e.g. from an application page.
  const to = typeof params.to === "string" ? params.to.split(",") : []
  const initial = students.filter((s) => to.includes(s.id)).map((s) => s.id)
  return (
    <NotificationComposer
      key={initial.join(",")}
      students={students}
      initialRecipients={initial}
    />
  )
}

async function History() {
  await requireAdmin()
  const sent = await listSent()
  if (sent.length === 0) {
    return <EmptyState>Nothing sent yet. Your notifications show up here.</EmptyState>
  }
  return (
    <ul className="flex flex-col gap-3">
      {sent.map((n) => (
        <li key={n.id}>
          <SentCard n={n} />
        </li>
      ))}
    </ul>
  )
}

function SentCard({ n }: { n: SentNotification }) {
  const direct = n.audience === "direct"
  const to = direct
    ? n.recipients.length <= 3
      ? n.recipients.join(", ")
      : `${n.recipients.slice(0, 3).join(", ")} +${n.recipients.length - 3} more`
    : audienceLabels[n.audience]

  return (
    <Panel className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="eyebrow rounded border border-navy/40 bg-navy/10 px-1.5 py-0.5 text-[10px] text-navy">
          {kindLabels[n.kind]}
        </span>
        <span
          className={
            direct
              ? "eyebrow rounded border border-gold/50 bg-gold-tint px-1.5 py-0.5 text-[10px] text-gold-ink"
              : "eyebrow rounded border border-line-strong px-1.5 py-0.5 text-[10px] text-muted"
          }
        >
          {direct ? "Personal" : audienceLabels[n.audience]}
        </span>
        <span className="ml-auto text-xs text-muted">{formatDateTime(n.createdAt)}</span>
      </div>
      <h3 className="text-lg font-semibold break-words">{n.title}</h3>
      <p className="text-sm whitespace-pre-line break-words text-muted">{n.body}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
        <span>
          To <span className="text-ink">{to}</span> · by {n.senderName ?? "a former admin"} ·
          read by{" "}
          <span className="font-mono text-ink">
            {n.readCount}
            {direct ? `/${n.recipients.length}` : ""}
          </span>
        </span>
        <DeleteNotificationButton id={n.id} />
      </div>
    </Panel>
  )
}
