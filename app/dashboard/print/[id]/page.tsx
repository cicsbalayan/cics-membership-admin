import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { FileDownload } from "@/components/print/file-download"
import { JobActions } from "@/components/print/job-actions"
import { JobEditor } from "@/components/print/job-editor"
import { PrintStatus, fileLifeLabel } from "@/components/print/print-status"
import { Panel, PageHeader, Skeleton } from "@/components/ui"
import { getPrintJob } from "@/lib/print-admin"
import { effectiveStatus } from "@/lib/print-jobs"
import { requireAdmin } from "@/lib/session"
import { formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "Print job" }

export default function PrintJobPage({ params }: PageProps<"/dashboard/print/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/print" className="eyebrow text-xs text-muted hover:text-navy">
        ← Print jobs
      </Link>
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <Detail params={params} />
      </Suspense>
    </div>
  )
}

async function Detail({ params }: Pick<PageProps<"/dashboard/print/[id]">, "params">) {
  await requireAdmin()
  const found = await getPrintJob((await params).id)
  if (!found) notFound()
  const j = found.job
  const status = effectiveStatus(j)
  const available = !!j.fileId && j.fileExpiresAt > new Date()
  const active = status === "sent" || status === "printing" || status === "ready"

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker={found.deskTitle} title={j.fileName} />
      <div className="flex flex-wrap items-center gap-3">
        <PrintStatus status={status} />
        <span className="text-sm text-muted">Sent {formatDateTime(j.createdAt)}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="flex flex-col gap-2">
          <h2 className="eyebrow text-xs text-navy">Student</h2>
          <p className="font-semibold">{found.studentName}</p>
          <p className="text-sm text-muted">
            {found.srCode && <span className="font-mono">{found.srCode} · </span>}
            {found.studentEmail}
          </p>
          <p className="text-sm">
            {j.member ? `Active member${found.memberNo ? ` (${found.memberNo})` : ""}` : "Not an active member"}
          </p>
          {found.membershipId && (
            <Link href={`/dashboard/applications/${found.membershipId}`} className="text-xs text-navy hover:underline">
              View membership
            </Link>
          )}
          {j.note && (
            <p className="mt-2 border-l-2 border-line-strong pl-3 text-sm whitespace-pre-line">{j.note}</p>
          )}
        </Panel>
        <Panel className="flex flex-col gap-3">
          <h2 className="eyebrow text-xs text-navy">File</h2>
          <p className="text-sm break-words">
            {j.fileName} · {j.filePages} {j.filePages === 1 ? "page" : "pages"}
          </p>
          <p className={available ? "text-sm text-amber" : "text-sm text-muted"}>
            {fileLifeLabel(j.fileExpiresAt, available)}
          </p>
          {available && j.fileId && <FileDownload fileId={j.fileId} name={j.fileName} />}
        </Panel>
      </div>

      <JobEditor
        job={{ id: j.id, option: j.option, copies: j.copies, pageRange: j.pageRange, filePages: j.filePages, member: j.member }}
        pricing={found.pricing}
        editable={active}
      />

      {active ? (
        <Panel className="flex flex-col gap-3">
          <h2 className="eyebrow text-xs text-navy">Update the student</h2>
          <p className="text-sm text-muted">
            Ready for pickup and Declined send the student a notification in the app with the total.
          </p>
          <JobActions key={status} id={j.id} status={status} />
        </Panel>
      ) : (
        j.reply && <p className="text-sm text-muted">Message sent: {j.reply}</p>
      )}
    </div>
  )
}
