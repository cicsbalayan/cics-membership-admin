"use client"

import { useState, useTransition } from "react"

import { updatePrintJob, type PrintActionState } from "@/app/dashboard/print/actions"
import { QuoteBreakdown } from "@/components/print/quote-breakdown"
import { Button, Field, Panel, Input, inputStyles } from "@/components/ui"
import type { ServicePricing } from "@/lib/db/schema"
import { PAGE_RANGE_MAX, PRINT_MAX_COPIES, countRange, quotePrint } from "@/lib/print-pricing"

type Job = {
  id: string
  option: string
  copies: number
  pageRange: string
  filePages: number
  member: boolean
}

/**
 * The job's options with the price worked out as you type, the same way the
 * app did. Saving recalculates it on the server.
 */
export function JobEditor({
  job,
  pricing,
  editable,
}: {
  job: Job
  pricing: ServicePricing | null
  editable: boolean
}) {
  const [option, setOption] = useState(job.option)
  const [copies, setCopies] = useState(job.copies)
  const [pageRange, setPageRange] = useState(job.pageRange)
  const [state, setState] = useState<PrintActionState>({})
  const [pending, startTransition] = useTransition()

  const rates = pricing?.rates ?? []
  const rate = rates.find((r) => r.label === option)
  const range = countRange(pageRange, job.filePages)
  const quote = rate && range.ok ? quotePrint({ rate, pages: range.pages, copies, member: job.member }) : null
  const changed = option !== job.option || copies !== job.copies || pageRange.trim() !== job.pageRange

  return (
    <Panel className="flex flex-col gap-5">
      <h2 className="eyebrow text-xs text-navy">Options and price</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Option">
          <select
            className={inputStyles}
            value={option}
            disabled={!editable}
            onChange={(e) => setOption(e.target.value)}
          >
            {!rate && <option value={option}>{option} (no longer offered)</option>}
            {rates.map((r) => (
              <option key={r.label} value={r.label}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Copies">
          <Input
            type="number"
            min={1}
            max={PRINT_MAX_COPIES}
            value={copies}
            disabled={!editable}
            onChange={(e) => setCopies(Math.max(1, Math.min(PRINT_MAX_COPIES, Number(e.target.value) || 1)))}
          />
        </Field>
        <Field label={`Pages (file has ${job.filePages})`}>
          <Input
            value={pageRange}
            maxLength={PAGE_RANGE_MAX}
            placeholder="All pages"
            disabled={!editable}
            onChange={(e) => setPageRange(e.target.value)}
          />
          {!range.ok && <span className="text-xs text-red">{range.error}</span>}
        </Field>
      </div>

      {quote ? (
        <QuoteBreakdown quote={quote} unit={pricing?.unit} member={job.member} className="max-w-md" />
      ) : (
        <p className="text-sm text-amber">Pick an option the desk still offers to see the price.</p>
      )}

      {editable && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={!changed || !quote || pending}
            onClick={() =>
              startTransition(async () => setState(await updatePrintJob(job.id, { option, copies, pageRange })))
            }
          >
            {pending ? "Saving…" : "Save new price"}
          </Button>
          {state.error && <span className="text-sm text-red">{state.error}</span>}
          {state.ok && !changed && <span className="text-sm text-green">Saved. The student sees the new total.</span>}
        </div>
      )}
    </Panel>
  )
}
