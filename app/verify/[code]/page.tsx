import type { Metadata } from "next"
import Image from "next/image"
import { Suspense } from "react"

import { Eyebrow, Skeleton } from "@/components/ui"
import { getByVerifyCode } from "@/lib/admin-data"
import { cn, formatDate, yearLevelLabel } from "@/lib/utils"

export const metadata: Metadata = { title: "Verify member" }

/** Where the QR on a student's digital ID points. Public, read-only. */
export default function VerifyPage({ params }: PageProps<"/verify/[code]">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="panel w-full max-w-md p-7">
        <div className="flex items-center gap-3">
          <Image
            src="/brand-icon.png"
            alt=""
            width={44}
            height={44}
            className="size-11 rounded-[12px]"
          />
          <div>
            <p className="eyebrow text-[11px] text-navy">Member verification</p>
            <p className="text-sm text-muted">CICS Student Council · BatStateU TNEU Balayan</p>
          </div>
        </div>
        <Suspense fallback={<Skeleton className="mt-6 h-48" />}>
          <Result params={params} />
        </Suspense>
      </div>
    </main>
  )
}

async function Result({ params }: { params: PageProps<"/verify/[code]">["params"] }) {
  const { code } = await params
  const m = await getByVerifyCode(code.toUpperCase())
  const active = m?.status === "approved"

  return (
    <div className="mt-6">
      <div
        className={cn(
          "flex items-center gap-3 rounded-lg border p-4",
          active ? "border-green/40 bg-green-tint" : "border-red/40 bg-red-tint"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid size-9 place-items-center rounded-full text-lg font-bold",
            active ? "bg-green text-white" : "bg-red text-white"
          )}
        >
          {active ? "✓" : "!"}
        </span>
        <div>
          <p className={cn("font-semibold", active ? "text-green" : "text-red")}>
            {active ? "Active CICS member" : m ? "Membership not active" : "No member found"}
          </p>
          <p className="text-xs text-muted">
            {active
              ? "This digital ID is valid."
              : m
                ? "This ID was revoked or is under review."
                : "Check the QR code and try again."}
          </p>
        </div>
      </div>

      {m && (
        <dl className="mt-5 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <dt><Eyebrow>Name</Eyebrow></dt>
            <dd className="mt-1 text-lg font-semibold">{m.fullName}</dd>
          </div>
          <div>
            <dt><Eyebrow>Member no.</Eyebrow></dt>
            <dd className="mt-1 font-mono text-navy">{m.memberNo ?? "—"}</dd>
          </div>
          <div>
            <dt><Eyebrow>Academic year</Eyebrow></dt>
            <dd className="mt-1">{m.academicYear}</dd>
          </div>
          <div>
            <dt><Eyebrow>Program</Eyebrow></dt>
            <dd className="mt-1">
              {m.program}, {yearLevelLabel(m.yearLevel)}
            </dd>
          </div>
          <div>
            <dt><Eyebrow>Member since</Eyebrow></dt>
            <dd className="mt-1">{m.reviewedAt ? formatDate(m.reviewedAt) : "—"}</dd>
          </div>
        </dl>
      )}
    </div>
  )
}
