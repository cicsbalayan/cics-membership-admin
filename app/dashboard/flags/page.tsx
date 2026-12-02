import type { Metadata } from "next"
import { Suspense } from "react"

import { FlagSwitch } from "@/components/flag-switch"
import { PageHeader, Skeleton } from "@/components/ui"
import { listFlags } from "@/lib/flags"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Feature flags" }

export default function FlagsPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Feature flags" title="Switches for the app" />
        <p className="max-w-3xl text-sm text-muted">
          Turn parts of the student app off without shipping a new build. The app checks
          these each time it opens and every couple of minutes while it&apos;s open. The
          server enforces them too, so older builds can&apos;t get around a switch. The study
          helper is the exception: it runs on the phone, so only the app enforces it.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="grid gap-4 lg:grid-cols-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-64" />
            ))}
          </div>
        }
      >
        <Flags />
      </Suspense>
    </div>
  )
}

async function Flags() {
  await requireAdmin()
  const flags = await listFlags()
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {flags.map((flag) => (
        <FlagSwitch key={flag.key} flag={flag} />
      ))}
    </div>
  )
}
