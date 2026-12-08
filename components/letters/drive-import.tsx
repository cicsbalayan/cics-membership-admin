"use client"

import Link from "next/link"
import { useState, useTransition } from "react"

import { importFromDrive, searchDrive } from "@/app/dashboard/letters/actions"
import { Button, Panel, Input } from "@/components/ui"
import type { DriveLetter } from "@/lib/letters/google"
import { formatDate } from "@/lib/utils"

/** Finds an old letter in Google Drive and turns it into an editable letter with Gemini. */
export function DriveImport({ ready }: { ready: boolean }) {
  const [term, setTerm] = useState("letter")
  const [files, setFiles] = useState<DriveLetter[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState<string | null>(null)
  const [searching, startSearch] = useTransition()
  const [, startImport] = useTransition()

  if (!ready) {
    return (
      <p className="text-sm text-muted">
        Have an old letter in Google Drive?{" "}
        <Link href="/dashboard/integrations" className="text-navy underline">
          Connect Composio and Gemini
        </Link>{" "}
        to import it as a starting point.
      </p>
    )
  }

  return (
    <Panel className="flex flex-col gap-4 p-4 sm:p-5">
      <div>
        <h3 className="font-semibold">Import from Google Drive</h3>
        <p className="text-sm text-muted">
          Search your Drive for a Word file or Google Doc, like the Request for Approval to Membership Fees letter.
          Gemini sorts it into this format word for word.
        </p>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          setError(null)
          startSearch(async () => {
            const res = await searchDrive(term)
            if (res.ok) setFiles(res.files)
            else setError(res.error)
          })
        }}
      >
        <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name or words in the letter" aria-label="Search Drive" />
        <Button type="submit" variant="outline" disabled={searching}>
          {searching ? "Searching…" : "Search Drive"}
        </Button>
      </form>
      {error && <p className="text-sm text-red">{error}</p>}
      {files && files.length === 0 && <p className="text-sm text-muted">Nothing matched. Try other words.</p>}
      {files && files.length > 0 && (
        <ul className="flex max-h-96 flex-col divide-y divide-line overflow-y-auto rounded-md border border-line">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
              <span className="min-w-0">
                <a href={f.url} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium hover:text-navy">
                  {f.name}
                </a>
                <span className="text-xs text-muted">
                  {f.kind === "gdoc" ? "Google Doc" : "Word"}
                  {f.modifiedTime && ` · ${formatDate(new Date(f.modifiedTime))}`}
                  {f.owner && ` · ${f.owner}`}
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                className="h-8 px-3 text-xs"
                disabled={!!importing}
                onClick={() => {
                  setError(null)
                  setImporting(f.id)
                  startImport(async () => {
                    const res = await importFromDrive({ id: f.id, kind: f.kind, name: f.name })
                    // Success redirects to the new letter; only failures come back.
                    if (res && !res.ok) setError(res.error)
                    setImporting(null)
                  })
                }}
              >
                {importing === f.id ? "Importing…" : "Import"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
