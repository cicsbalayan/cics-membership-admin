import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { LetterEditor } from "@/components/letters/letter-editor"
import { Skeleton } from "@/components/ui"
import { currentAcademicYear } from "@/lib/academic-year"
import { integrationStatus } from "@/lib/integrations/store"
import { getLetter } from "@/lib/letters/data"
import { docUrl } from "@/lib/letters/google"
import { PRESET_IDS, isPresetId, presets } from "@/lib/letters/presets"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Letter" }

/** Gemini drafts and Google Docs saves can take a while. */
export const maxDuration = 120

export default function LetterPage({ params }: PageProps<"/dashboard/letters/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/letters" className="readout text-xs text-muted hover:text-cyan">
        ← Letters
      </Link>
      <Suspense fallback={<Skeleton className="h-[48rem]" />}>
        <Editor params={params} />
      </Suspense>
    </div>
  )
}

async function Editor({ params }: Pick<PageProps<"/dashboard/letters/[id]">, "params">) {
  await requireAdmin()
  const { id } = await params
  const [letter, status] = await Promise.all([getLetter(id), integrationStatus()])
  if (!letter) notFound()
  const ay = currentAcademicYear()

  return (
    <LetterEditor
      key={letter.id}
      letter={{
        id: letter.id,
        title: letter.title,
        body: letter.body,
        brief: letter.brief,
        docUrl: letter.docId ? docUrl(letter.docId) : null,
      }}
      gemini={!!status.gemini.source}
      composio={!!status.composio.source}
      briefPlaceholder={presets[isPresetId(letter.preset) ? letter.preset : "blank"].briefPlaceholder}
      defaultTitles={[...PRESET_IDS.map((p) => presets[p].title(ay)), "Imported letter"]}
    />
  )
}
