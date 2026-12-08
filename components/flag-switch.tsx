"use client"

import { useState, useTransition } from "react"

import { updateFlag } from "@/app/dashboard/flags/actions"
import { Button, Panel } from "@/components/ui"
import { FLAG_MESSAGE_MAX, flagInfo } from "@/lib/flag-info"
import type { FlagRow } from "@/lib/flags"
import { cn, formatDateTime } from "@/lib/utils"

export function FlagSwitch({ flag }: { flag: FlagRow }) {
  const info = flagInfo[flag.key]
  const [enabled, setEnabled] = useState(flag.enabled)
  const [message, setMessage] = useState(flag.message)
  const [savedMessage, setSavedMessage] = useState(flag.message)
  const [error, setError] = useState<string>()
  const [pending, startTransition] = useTransition()

  function save(next: { enabled: boolean; message: string }) {
    setError(undefined)
    startTransition(async () => {
      const result = await updateFlag({ key: flag.key, ...next })
      if (result.error) return setError(result.error)
      setEnabled(next.enabled)
      setSavedMessage(next.message)
    })
  }

  function toggle() {
    const next = !enabled
    if (!next && flag.key === "app") {
      const sure = confirm(
        "Put the app in maintenance? Every student loses access until you turn it back on."
      )
      if (!sure) return
    }
    save({ enabled: next, message })
  }

  const messageChanged = message.trim() !== savedMessage.trim()

  return (
    <Panel
      className={cn(
        "flex flex-col gap-4",
        !enabled && "border-red/35 bg-[linear-gradient(var(--red-tint),var(--surface)_70%)]"
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{info.label}</h2>
          <p className="mt-1 text-sm text-muted">{info.offEffect}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={`${info.label}: ${enabled ? "on" : "off"}`}
          disabled={pending}
          onClick={toggle}
          className={cn(
            "relative mt-1 h-7 w-12 shrink-0 rounded-full shadow-well transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-navy/25 disabled:opacity-60",
            enabled ? "bg-green" : "bg-ink/20"
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute top-0.75 size-5.5 rounded-full bg-white shadow-raised transition-all",
              enabled ? "left-[calc(100%-1.6rem)]" : "left-0.75"
            )}
          />
        </button>
      </div>

      <p className={cn("eyebrow text-[11px]", enabled ? "text-green" : "text-red")}>
        {pending ? "Saving…" : enabled ? "On · students can use it" : "Off · switched off for students"}
      </p>

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-ink">
          Message students see while it&apos;s off
        </span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={FLAG_MESSAGE_MAX}
          rows={2}
          placeholder={info.defaultMessage}
          className="rounded-[10px] border border-line-strong bg-sunken p-3 text-sm shadow-well outline-none placeholder:text-faint transition focus:border-navy/45 focus:bg-surface focus:shadow-focus"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
        <span>
          {flag.updatedAt
            ? `Last changed ${formatDateTime(flag.updatedAt)}${flag.updatedBy ? ` by ${flag.updatedBy}` : ""}`
            : "Never changed"}
        </span>
        <span className="flex items-center gap-3">
          {error && <span className="text-red">{error}</span>}
          {messageChanged && (
            <Button
              variant="outline"
              className="h-8 px-3 text-xs"
              disabled={pending}
              onClick={() => save({ enabled, message })}
            >
              Save message
            </Button>
          )}
        </span>
      </div>
    </Panel>
  )
}
