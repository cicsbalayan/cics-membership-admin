"use client"

import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react"

import { removeGeminiKey, saveGeminiKey } from "@/app/dashboard/integrations/actions"
import { StatusDot } from "@/components/integrations/composio-card"
import { Button, Panel, Input } from "@/components/ui"
import { GEMINI_KEY_PAGE, findGeminiKey } from "@/lib/integrations/gemini-key"
import type { IntegrationStatus } from "@/lib/integrations/store"

async function readClipboard() {
  try {
    return await navigator.clipboard.readText()
  } catch {
    return null
  }
}

/**
 * "Get a key from Gemini", as in Tadone: Google has no API that hands out AI
 * Studio keys, so open the key page and pick the key up as soon as it is
 * copied (clipboard on return, or a paste anywhere on this page).
 */
export function GeminiCard({ status }: { status: IntegrationStatus["gemini"] }) {
  const [waiting, setWaiting] = useState(false)
  const [pasted, setPasted] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const before = useRef<string | null>(null)

  function save(key: string) {
    setError(null)
    start(async () => {
      const res = await saveGeminiKey(key)
      if (!res.ok) return setError(res.error)
      setSaved(`Key ${res.hint} saved. Letters will use ${res.model}.`)
      setWaiting(false)
      setPasted("")
    })
  }
  const onKeyFound = useEffectEvent((key: string) => save(key))

  useEffect(() => {
    if (!waiting) return
    const check = async () => {
      if (document.visibilityState !== "visible") return
      const key = findGeminiKey(await readClipboard())
      if (key && key !== before.current) onKeyFound(key)
    }
    const onPaste = (e: ClipboardEvent) => {
      const key = findGeminiKey(e.clipboardData?.getData("text/plain"))
      if (key) {
        e.preventDefault()
        onKeyFound(key)
      }
    }
    window.addEventListener("focus", check)
    document.addEventListener("visibilitychange", check)
    document.addEventListener("paste", onPaste)
    return () => {
      window.removeEventListener("focus", check)
      document.removeEventListener("visibilitychange", check)
      document.removeEventListener("paste", onPaste)
    }
  }, [waiting])

  async function getKey() {
    setError(null)
    setSaved(null)
    window.open(GEMINI_KEY_PAGE, "_blank", "noopener")
    // Remember what was copied before, so an old key isn't mistaken for the new one.
    before.current = findGeminiKey(await readClipboard())
    setWaiting(true)
  }

  return (
    <Panel className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Gemini</h2>
          <p className="text-sm text-muted">Drafts letters and reads old ones from Drive. A free AI Studio key is enough.</p>
        </div>
        <StatusDot on={!!status.source} />
      </div>

      {status.broken && (
        <p className="rounded-md border border-amber/40 bg-amber-tint px-3 py-2 text-sm text-amber">
          The saved key can&apos;t be read any more (the server secret changed). Get a key again.
        </p>
      )}

      {status.source && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-sunken px-3 py-2.5">
          <span className="text-sm">
            {status.source === "env" ? "GEMINI_API_KEY from the server" : `Key ${status.keyHint}`} ·{" "}
            <span className="font-mono text-xs text-navy">{status.model}</span>
          </span>
          {status.source === "console" && (
            <Button variant="ghost" className="h-8 px-3 text-xs" disabled={pending} onClick={() => start(async () => void (await removeGeminiKey()))}>
              Remove key
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant={status.source ? "outline" : "primary"} disabled={pending} onClick={getKey}>
          {status.source ? "Use a different key" : "Get a key from Gemini"}
        </Button>
      </div>

      {waiting && (
        <ol className="flex list-decimal flex-col gap-1 rounded-md border border-navy/40 bg-navy/5 py-2.5 pr-3 pl-8 text-sm">
          <li>On the AI Studio tab, sign in and press Create API key.</li>
          <li>Copy the key, then come back to this tab. It is picked up by itself.</li>
          <li className="text-muted">
            If your browser blocks reading the clipboard, press Ctrl+V here or paste it below.{" "}
            <button type="button" className="underline" onClick={() => setWaiting(false)}>
              Cancel
            </button>
          </li>
        </ol>
      )}

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          save(pasted)
        }}
      >
        <Input
          type="password"
          autoComplete="off"
          value={pasted}
          placeholder="Or paste a key: AIza… or AQ.…"
          aria-label="Gemini API key"
          onChange={(e) => setPasted(e.target.value)}
          onPaste={(e) => {
            // A pasted key saves right away; typed text waits for Save key.
            const key = findGeminiKey(e.clipboardData.getData("text/plain"))
            if (!key) return
            e.preventDefault()
            e.stopPropagation()
            save(key)
          }}
        />
        <Button type="submit" variant="outline" disabled={pending || !pasted.trim()}>
          {pending ? "Checking…" : "Save key"}
        </Button>
      </form>

      {saved && <p className="text-sm text-green">{saved}</p>}
      {error && <p className="text-sm text-red">{error}</p>}
    </Panel>
  )
}
