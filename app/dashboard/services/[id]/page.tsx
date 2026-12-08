import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { DeleteServiceButton } from "@/components/delete-service-button"
import { RequestActions } from "@/components/request-actions"
import { RequestBadge, ServiceBadges } from "@/components/service-badges"
import { ServiceForm } from "@/components/service-form"
import { EmptyState, Panel, PageHeader, Skeleton } from "@/components/ui"
import { getService, listRequests, type RequestRow } from "@/lib/service-admin"
import { requireAdmin } from "@/lib/session"
import { formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "Service" }

export default function ServicePage({
  params,
  searchParams,
}: PageProps<"/dashboard/services/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/services" className="eyebrow text-xs text-muted hover:text-navy">
        ← Services
      </Link>
      <Suspense fallback={<Skeleton className="h-[40rem]" />}>
        <ServiceDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function ServiceDetail({
  params,
  searchParams,
}: Pick<PageProps<"/dashboard/services/[id]">, "params" | "searchParams">) {
  await requireAdmin()
  const [{ id }, query] = await Promise.all([params, searchParams])
  const service = await getService(id)
  if (!service) notFound()
  const requests = await listRequests(service.id)
  const open = requests.filter((r) => r.status === "open").length

  return (
    <div className="flex flex-col gap-8">
      <PageHeader kicker="Service" title={service.title}>
        <DeleteServiceButton id={service.id} requests={requests.length} />
      </PageHeader>
      <ServiceBadges status={service.status} audience={service.audience} kind={service.kind} pricing={service.pricing} links={service.links} />

      <ServiceForm key={service.updatedAt.toISOString()} service={service} saved={query.saved === "1"} />

      {(service.kind === "request" || requests.length > 0) && (
        <section className="flex flex-col gap-4">
          <h2 className="eyebrow text-xs text-navy">
            Requests · {open} open · {requests.length} total
          </h2>
          {requests.length === 0 ? (
            <EmptyState>
              No requests yet. Students send them from this service in the app, and your
              reply reaches their inbox.
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-3">
              {requests.map((r) => (
                <li key={r.id}>
                  <RequestCard r={r} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

function RequestCard({ r }: { r: RequestRow }) {
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <RequestBadge status={r.status} />
        <span className="font-semibold">{r.studentName}</span>
        <span className="text-xs text-muted">
          {r.srCode ? <span className="font-mono">{r.srCode}</span> : r.studentEmail}
          {r.memberNo ? ` · ${r.memberNo}` : " · not a member"}
        </span>
        <span className="ml-auto text-xs text-muted">{formatDateTime(r.createdAt)}</span>
      </div>
      <p className="text-sm whitespace-pre-line break-words">{r.message}</p>
      {r.status === "open" ? (
        <RequestActions id={r.id} />
      ) : (
        <p className="border-t border-line pt-3 text-xs text-muted">
          {r.status === "done" ? "Done" : "Declined"}
          {r.resolvedAt ? ` ${formatDateTime(r.resolvedAt)}` : ""}
          {r.reply ? (
            <>
              {" · "}
              <span className="text-ink">{r.reply}</span>
            </>
          ) : null}
        </p>
      )}
      {r.membershipId && (
        <Link
          href={`/dashboard/applications/${r.membershipId}`}
          className="self-start text-xs text-navy hover:underline"
        >
          View membership
        </Link>
      )}
    </Panel>
  )
}
