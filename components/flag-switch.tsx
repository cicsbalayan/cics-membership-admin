"use client"

import { useState, useTransition } from "react"

import { updateFlag } from "@/app/dashboard/flags/actions"
import { Button, Hud } from "@/components/ui"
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
    <Hud
      className={cn(
        "flex flex-col gap-4",
        !enabled && "border-rose/40 shadow-[0_0_0_1px_rgb(255_95_122/0.2)]"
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
            "relative mt-1 h-7 w-12 shrink-0 rounded-full border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-cyan/60 disabled:opacity-60",
            enabled ? "border-mint/60 bg-mint/25" : "border-rose/50 bg-rose/15"
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute top-0.5 size-5.5 rounded-full transition-all",
              enabled
                ? "left-[calc(100%-1.5rem)] bg-mint shadow-[0_0_12px_var(--mint)]"
                : "left-0.5 bg-rose"
            )}
          />
        </button>
      </div>

      <p className={cn("readout text-[11px]", enabled ? "text-mint" : "text-rose")}>
        {pending ? "Saving…" : enabled ? "On · students can use it" : "Off · switched off for students"}
      </p>

      <label className="flex flex-col gap-1.5">
        <span className="readout text-[11px] text-muted">
          Message students see while it&apos;s off
        </span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={FLAG_MESSAGE_MAX}
          rows={2}
          placeholder={info.defaultMessage}
          className="rounded-md border border-line-strong bg-room/60 p-3 text-sm outline-none placeholder:text-muted/60 focus:border-cyan/70 focus:ring-2 focus:ring-cyan/20"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
        <span>
          {flag.updatedAt
            ? `Last changed ${formatDateTime(flag.updatedAt)}${flag.updatedBy ? ` by ${flag.updatedBy}` : ""}`
            : "Never changed"}
        </span>
        <span className="flex items-center gap-3">
          {error && <span className="text-rose">{error}</span>}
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
    </Hud>
  )
}
