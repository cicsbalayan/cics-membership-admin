import type { Metadata } from "next"
import Image from "next/image"
import { Suspense } from "react"

import { Readout, Skeleton } from "@/components/ui"
import { getByVerifyCode } from "@/lib/admin-data"
import { cn, formatDate, yearLevelLabel } from "@/lib/utils"

export const metadata: Metadata = { title: "Verify member" }

/** Where the QR on a student's digital ID points. Public, read-only. */
export default function VerifyPage({ params }: PageProps<"/verify/[code]">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="hud w-full max-w-md p-7">
        <div className="flex items-center gap-3">
          <Image
            src="/brand-icon.png"
            alt=""
            width={44}
            height={44}
            className="size-11 rounded-[12px]"
          />
          <div>
            <p className="readout text-[11px] text-cyan">Member verification</p>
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
          active ? "border-mint/40 bg-mint/10" : "border-rose/40 bg-rose/10"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid size-9 place-items-center rounded-full text-lg font-bold",
            active ? "bg-mint text-[#03140c]" : "bg-rose text-white"
          )}
        >
          {active ? "✓" : "!"}
        </span>
        <div>
          <p className={cn("font-semibold", active ? "text-mint" : "text-rose")}>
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
            <dt><Readout>Name</Readout></dt>
            <dd className="mt-1 text-lg font-semibold">{m.fullName}</dd>
          </div>
          <div>
            <dt><Readout>Member no.</Readout></dt>
            <dd className="mt-1 font-mono text-cyan">{m.memberNo ?? "—"}</dd>
          </div>
          <div>
            <dt><Readout>Academic year</Readout></dt>
            <dd className="mt-1">{m.academicYear}</dd>
          </div>
          <div>
            <dt><Readout>Program</Readout></dt>
            <dd className="mt-1">
              {m.program}, {yearLevelLabel(m.yearLevel)}
            </dd>
          </div>
          <div>
            <dt><Readout>Member since</Readout></dt>
            <dd className="mt-1">{m.reviewedAt ? formatDate(m.reviewedAt) : "—"}</dd>
          </div>
        </dl>
      )}
    </div>
  )
}
