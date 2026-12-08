"use client"

import { useMemo, useState, useTransition, type FormEvent, type KeyboardEvent } from "react"

import { sendNotification, type SendState } from "@/app/dashboard/notifications/actions"
import { Button, Field, Panel, Eyebrow, StatusBadge, inputStyles } from "@/components/ui"
import type { NotificationAudience } from "@/lib/db/schema"
import { BODY_MAX, TITLE_MAX, kindLabels } from "@/lib/notification-labels"
import type { Student } from "@/lib/notifications"
import { cn } from "@/lib/utils"

type Kind = "announcement" | "update"

export function NotificationComposer({
  students,
  initialRecipients,
}: {
  students: Student[]
  initialRecipients: string[]
}) {
  const [kind, setKind] = useState<Kind>("announcement")
  const [audience, setAudience] = useState<NotificationAudience>(
    initialRecipients.length > 0 ? "direct" : "everyone"
  )
  const [recipients, setRecipients] = useState<string[]>(initialRecipients)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [result, setResult] = useState<SendState>({})
  const [sending, startSending] = useTransition()

  const members = students.filter((s) => s.status === "approved").length
  const audiences: { value: NotificationAudience; label: string; hint: string }[] = [
    { value: "everyone", label: "Everyone", hint: `${students.length} student accounts` },
    { value: "members", label: "Active members", hint: `${members} approved` },
    { value: "direct", label: "Specific students", hint: "Pick who gets it" },
  ]

  function submit(e: FormEvent) {
    e.preventDefault()
    startSending(async () => {
      const r = await sendNotification({
        title,
        body,
        kind,
        audience,
        recipients: audience === "direct" ? recipients : [],
      })
      setResult(r)
      if (r.sentTo) {
        setTitle("")
        setBody("")
        setRecipients([])
      }
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
      <Panel>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <Eyebrow>Compose</Eyebrow>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="eyebrow mb-1.5 text-[11px] text-muted">Type</legend>
            <div className="flex gap-2">
              {(["announcement", "update"] as const).map((k) => (
                <Choice
                  key={k}
                  name="kind"
                  checked={kind === k}
                  onSelect={() => setKind(k)}
                  label={kindLabels[k]}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="eyebrow mb-1.5 text-[11px] text-muted">Send to</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {audiences.map((a) => (
                <Choice
                  key={a.value}
                  name="audience"
                  checked={audience === a.value}
                  onSelect={() => setAudience(a.value)}
                  label={a.label}
                  hint={a.hint}
                />
              ))}
            </div>
          </fieldset>

          {audience === "direct" && (
            <RecipientPicker
              students={students}
              selected={recipients}
              onChange={setRecipients}
            />
          )}

          <Field label="Title">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={TITLE_MAX}
              required
              placeholder="e.g. General assembly this Friday"
              className={inputStyles}
            />
            <Counter value={title} max={TITLE_MAX} />
          </Field>

          <Field label="Message">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={BODY_MAX}
              required
              rows={5}
              placeholder="What students need to know, where and when."
              className={cn(inputStyles, "h-auto py-2.5 leading-relaxed")}
            />
            <Counter value={body} max={BODY_MAX} />
          </Field>

          {result.error && <p className="text-sm text-red">{result.error}</p>}
          {result.sentTo && !result.error && (
            <p className="text-sm text-green">
              Sent to {result.sentTo}. Phones pick it up within about 30 minutes, or
              right away when the app is open.
            </p>
          )}

          <div className="flex items-center gap-3">
            <Button
              type="submit"
              disabled={
                sending ||
                !title.trim() ||
                !body.trim() ||
                (audience === "direct" && recipients.length === 0)
              }
            >
              {sending ? "Sending…" : "Send notification"}
            </Button>
            <span className="text-xs text-muted">
              {audience === "direct"
                ? `${recipients.length} selected`
                : audiences.find((a) => a.value === audience)?.hint}
            </span>
          </div>
        </form>
      </Panel>

      <Panel className="flex flex-col gap-4 self-start">
        <Eyebrow>Preview in the app</Eyebrow>
        <div className="rounded-lg border border-line-strong bg-sunken p-4">
          <div className="flex items-center gap-2">
            <span className="eyebrow rounded border border-navy/40 bg-navy/10 px-1.5 py-0.5 text-[10px] text-navy">
              {kindLabels[kind]}
            </span>
            {audience === "direct" && (
              <span className="eyebrow rounded border border-gold/50 bg-gold-tint px-1.5 py-0.5 text-[10px] text-gold-ink">
                Personal
              </span>
            )}
            <span className="ml-auto text-[11px] text-muted">now</span>
          </div>
          <p className="mt-2 font-semibold break-words">
            {title.trim() || "Your title"}
          </p>
          <p className="mt-1 text-sm whitespace-pre-line break-words text-muted">
            {body.trim() || "Your message shows here."}
          </p>
        </div>
        <ul className="flex list-disc flex-col gap-1.5 pl-4 text-xs text-muted">
          <li>Students see it in the app&apos;s inbox and as a phone notification.</li>
          <li>
            &ldquo;Everyone&rdquo; and &ldquo;Active members&rdquo; also reach students who
            join later.
          </li>
          <li>
            Students already get an automatic notice when their application is approved
            or rejected.
          </li>
        </ul>
      </Panel>
    </div>
  )
}

function Choice({
  name,
  checked,
  onSelect,
  label,
  hint,
}: {
  name: string
  checked: boolean
  onSelect: () => void
  label: string
  hint?: string
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer flex-col rounded-md border px-3 py-2 transition-colors has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-navy/60",
        checked
          ? "border-navy/60 bg-navy/10 text-ink"
          : "border-line-strong bg-sunken text-muted hover:border-navy/40 hover:text-ink"
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <span className="text-sm font-semibold">{label}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span
      className={cn(
        "self-end font-mono text-[11px]",
        value.length > max * 0.9 ? "text-amber" : "text-muted/70"
      )}
    >
      {value.length}/{max}
    </span>
  )
}

function RecipientPicker({
  students,
  selected,
  onChange,
}: {
  students: Student[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const [query, setQuery] = useState("")
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students])

  const term = query.trim().toLowerCase()
  const matches = term
    ? students
        .filter(
          (s) =>
            !selected.includes(s.id) &&
            [s.name, s.email, s.srCode, s.memberNo].some((v) =>
              v?.toLowerCase().includes(term)
            )
        )
        .slice(0, 8)
    : []

  function add(id: string) {
    onChange([...selected, id])
    setQuery("")
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter adds the top match instead of submitting the form.
    if (e.key === "Enter") {
      e.preventDefault()
      if (matches[0]) add(matches[0].id)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="eyebrow text-[11px] text-muted">Students</span>
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((id) => {
            const s = byId.get(id)
            return (
              <li
                key={id}
                className="flex items-center gap-2 rounded-md border border-gold/40 bg-gold-tint py-1 pr-1 pl-2.5 text-sm"
              >
                <span>{s?.name ?? "Unknown student"}</span>
                {s?.srCode && (
                  <span className="font-mono text-[11px] text-muted">{s.srCode}</span>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${s?.name ?? "student"}`}
                  onClick={() => onChange(selected.filter((x) => x !== id))}
                  className="grid size-6 place-items-center rounded text-muted hover:bg-ink/[0.07] hover:text-ink"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="relative">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search name, SR code, email or member no."
          aria-label="Search students"
          className={inputStyles}
        />
        {term && (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-auto rounded-md border border-line-strong bg-surface shadow-xl">
            {matches.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-muted">No students match.</li>
            ) : (
              matches.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => add(s.id)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-ink/5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{s.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {[s.srCode, s.memberNo, s.email].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {s.status ? (
                      <StatusBadge status={s.status} />
                    ) : (
                      <span className="text-[11px] text-muted">No application</span>
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
