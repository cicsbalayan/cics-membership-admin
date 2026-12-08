import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { createLetter } from "@/app/dashboard/letters/actions"
import { DriveImport } from "@/components/letters/drive-import"
import { EmptyState, Panel, PageHeader, Skeleton, buttonStyles } from "@/components/ui"
import { integrationStatus } from "@/lib/integrations/store"
import { listLetters } from "@/lib/letters/data"
import { PRESET_IDS, presets } from "@/lib/letters/presets"
import { requireAdmin } from "@/lib/session"
import { cn, formatDateTime } from "@/lib/utils"

export const metadata: Metadata = { title: "Letters" }

/** Importing from Drive downloads the file and asks Gemini, which can take a while. */
export const maxDuration = 120

export default function LettersPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Officers only" title="Letters">
          <Link href="/dashboard/integrations" className={buttonStyles.outline}>
            Gemini &amp; Google setup
          </Link>
        </PageHeader>
        <p className="max-w-3xl text-sm text-muted">
          Council letters in the format of the Request for Approval letters: pick a starting point, let Gemini draft
          it from a brief, fix the wording on the page, then print it or save it to Google Docs. Names carry over
          from your last letter.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Letters />
      </Suspense>
    </div>
  )
}

async function Letters() {
  await requireAdmin()
  const [letters, status] = await Promise.all([listLetters(), integrationStatus()])

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h2 className="eyebrow text-xs text-navy">New letter</h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {PRESET_IDS.map((id) => (
            <li key={id}>
              <form action={createLetter.bind(null, id)} className="h-full">
                <button type="submit" className="block h-full w-full text-left">
                  <Panel className="flex h-full flex-col gap-1.5 p-4 transition-colors hover:border-navy/50 sm:p-5">
                    <span className="font-semibold">{presets[id].label}</span>
                    <span className="text-sm text-muted">{presets[id].hint}</span>
                  </Panel>
                </button>
              </form>
            </li>
          ))}
        </ul>
        <DriveImport ready={!!status.composio.source && !!status.gemini.source} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="eyebrow text-xs text-navy">Saved letters · {letters.length}</h2>
        {letters.length === 0 ? (
          <EmptyState>No letters yet. Start one above, or import an old letter from Google Drive.</EmptyState>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {letters.map((l) => (
              <li key={l.id}>
                <Link href={`/dashboard/letters/${l.id}`} className="block">
                  <Panel className="flex flex-col gap-2 p-4 transition-colors hover:border-navy/50 sm:p-5">
                    <span className="font-semibold break-words">{l.title}</span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span>{l.preset === "drive" ? "Imported from Drive" : (presets[l.preset as keyof typeof presets]?.label ?? "Letter")}</span>
                      <span>
                        Updated {formatDateTime(l.updatedAt)}
                        {l.updatedByName ? ` by ${l.updatedByName}` : ""}
                      </span>
                      {l.docId && <span className={cn("text-navy")}>Google Doc</span>}
                    </span>
                  </Panel>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
