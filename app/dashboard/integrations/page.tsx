import type { Metadata } from "next"
import { Suspense } from "react"

import { ComposioCard } from "@/components/integrations/composio-card"
import { GeminiCard } from "@/components/integrations/gemini-card"
import { PageHeader, Skeleton } from "@/components/ui"
import { cliKey, connections } from "@/lib/integrations/composio"
import { GOOGLE_TOOLKITS, composioCreds, integrationStatus, type GoogleToolkit } from "@/lib/integrations/store"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Integrations" }

export default function IntegrationsPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Integrations" title="Gemini & Google" />
        <p className="max-w-3xl text-sm text-muted">
          The Letters tool drafts with Gemini and reaches Google Drive and Docs through Composio, the same setup as
          Tadone: sign in once and the keys are picked up for you. The council shares one of each. Keys are stored
          encrypted and never shown in the console.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Cards />
      </Suspense>
    </div>
  )
}

async function Cards() {
  await requireAdmin()
  const [status, cli, creds] = await Promise.all([integrationStatus(), cliKey(), composioCreds()])
  let google: GoogleToolkit[] = []
  let googleError: string | null = null
  if (creds) {
    try {
      google = Object.keys(await connections(creds)).filter((t): t is GoogleToolkit => t in GOOGLE_TOOLKITS)
    } catch (e) {
      googleError = e instanceof Error ? e.message : "Couldn't reach Composio."
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <ComposioCard
        status={status.composio}
        cliAvailable={!!cli}
        google={google}
        googleError={googleError}
        toolkits={Object.entries(GOOGLE_TOOLKITS).map(([slug, t]) => ({ slug: slug as GoogleToolkit, ...t }))}
      />
      <GeminiCard status={status.gemini} />
    </div>
  )
}
