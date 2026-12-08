import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { ReviewPanel } from "@/components/review-panel"
import {
  Panel,
  PageHeader,
  Eyebrow,
  Skeleton,
  StatusBadge,
  buttonStyles,
} from "@/components/ui"
import { getMembership } from "@/lib/admin-data"
import { verifyUrl } from "@/lib/membership"
import { requireAdmin } from "@/lib/session"
import { formatDateTime, yearLevelLabel } from "@/lib/utils"

export const metadata: Metadata = { title: "Application" }

export default function ApplicationPage({
  params,
}: PageProps<"/dashboard/applications/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/dashboard/applications"
        className="eyebrow text-xs text-muted hover:text-navy"
      >
        ← Applications
      </Link>
      <Suspense fallback={<Skeleton className="h-[28rem]" />}>
        <Application params={params} />
      </Suspense>
    </div>
  )
}

async function Application({
  params,
}: {
  params: PageProps<"/dashboard/applications/[id]">["params"]
}) {
  await requireAdmin()
  const { id } = await params
  const m = await getMembership(id)
  if (!m) notFound()

  const details: [string, React.ReactNode][] = [
    ["SR code", <span key="sr" className="font-mono">{m.srCode}</span>],
    ["School email", m.email],
    ["Program", m.program],
    ["Year & section", `${yearLevelLabel(m.yearLevel)}, section ${m.section}`],
    ["Contact number", m.contactNumber ?? "Not given"],
    ["Academic year", m.academicYear],
    ["Submitted", formatDateTime(m.submittedAt)],
    ["Account created", formatDateTime(m.accountCreatedAt)],
  ]

  return (
    <>
      <PageHeader kicker={m.memberNo ?? "Application"} title={m.fullName}>
        <div className="flex items-center gap-3">
          <StatusBadge status={m.status} />
          <Link
            href={`/dashboard/notifications?to=${m.userId}`}
            className={buttonStyles.outline}
          >
            Notify student
          </Link>
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <Eyebrow>Applicant</Eyebrow>
          <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-0.5 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel>
          <Eyebrow>Review</Eyebrow>
          {m.reviewedAt && (
            <p className="mt-3 text-sm text-muted">
              {m.status === "approved" ? "Approved" : "Rejected"} by{" "}
              <span className="text-ink">{m.reviewerName ?? "an admin"}</span> on{" "}
              {formatDateTime(m.reviewedAt)}.
            </p>
          )}
          {m.reviewNote && (
            <p className="mt-3 rounded-md border border-red/30 bg-red/5 p-3 text-sm">
              {m.reviewNote}
            </p>
          )}
          {m.status === "approved" && m.verifyCode && (
            <p className="mt-3 text-sm text-muted">
              Digital ID check:{" "}
              <a
                href={verifyUrl(m.verifyCode)}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-navy hover:underline"
              >
                /verify/{m.verifyCode}
              </a>
            </p>
          )}
          <div className="mt-5">
            <ReviewPanel id={m.id} status={m.status} />
          </div>
        </Panel>
      </div>
    </>
  )
}
