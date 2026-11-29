"use client"

import { Button, Field, Input } from "@/components/ui"
import type { ServiceLink } from "@/lib/db/schema"
import { LINKS_MAX, LINK_NOTE_MAX, LINK_TITLE_MAX } from "@/lib/service-info"

const blank: ServiceLink = { title: "", note: "", url: "" }

/**
 * A list of links on one service, e.g. every capstone with its Drive folder.
 * Students see the titles and notes in the app and open each link there.
 */
export function LinkFields({
  value,
  error,
  onChange,
}: {
  value: ServiceLink[] | null
  error?: string
  onChange: (value: ServiceLink[] | null) => void
}) {
  if (!value) {
    return (
      <div className="flex flex-col items-start gap-2">
        <span className="readout text-[11px] text-muted">List of links</span>
        <p className="text-sm text-muted">
          Add several links students can open, e.g. each capstone and its Drive folder, or a set of
          reviewers. Members-only links stay hidden from non-members.
        </p>
        <Button type="button" variant="outline" onClick={() => onChange([{ ...blank }])}>
          Add a list of links
        </Button>
      </div>
    )
  }

  const set = (i: number, patch: Partial<ServiceLink>) =>
    onChange(value.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const move = (i: number, to: number) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(to, 0, item)
    onChange(next)
  }

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="readout mb-2 text-[11px] text-muted">
        List of links · {value.length}/{LINKS_MAX}
      </legend>

      <div className="flex flex-col gap-3">
        {value.map((l, i) => (
          <div
            key={i}
            className="grid items-end gap-3 rounded-md border border-line-strong p-3 lg:grid-cols-[1fr_1fr_auto]"
          >
            <Field label={`Link ${i + 1} title`}>
              <Input
                value={l.title}
                maxLength={LINK_TITLE_MAX}
                placeholder="e.g. Smart Attendance System"
                onChange={(e) => set(i, { title: e.target.value })}
              />
            </Field>
            <Field label="Note (optional)">
              <Input
                value={l.note}
                maxLength={LINK_NOTE_MAX}
                placeholder="e.g. BSIT 2025 · Team Lumen"
                onChange={(e) => set(i, { note: e.target.value })}
              />
            </Field>
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                aria-label={`Move link ${i + 1} up`}
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                ↑
              </Button>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Move link ${i + 1} down`}
                disabled={i === value.length - 1}
                onClick={() => move(i, i + 1)}
              >
                ↓
              </Button>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Remove link ${i + 1}`}
                onClick={() => onChange(value.length === 1 ? null : value.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
            <div className="lg:col-span-3">
              <Input
                type="url"
                value={l.url}
                aria-label={`Link ${i + 1} address`}
                placeholder="https://drive.google.com/…"
                onChange={(e) => set(i, { url: e.target.value })}
              />
            </div>
          </div>
        ))}
      </div>

      {error && <span className="text-xs text-rose">{error}</span>}

      <div className="flex flex-wrap gap-2">
        {value.length < LINKS_MAX && (
          <Button type="button" variant="outline" onClick={() => onChange([...value, { ...blank }])}>
            Add another link
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={() => onChange(null)}>
          Remove list
        </Button>
      </div>
    </fieldset>
  )
}
