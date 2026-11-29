"use client"

import { useEffect, useRef, useState, useTransition } from "react"

import {
  connectGoogle,
  disconnectGoogle,
  finishComposioSignIn,
  googleStatus,
  signOutComposio,
  startComposioSignIn,
  adoptComposioCli,
} from "@/app/dashboard/integrations/actions"
import { Button, Hud } from "@/components/ui"
import type { GoogleToolkit, IntegrationStatus } from "@/lib/integrations/store"
import { cn } from "@/lib/utils"

type Toolkit = { slug: GoogleToolkit; name: string; use: string }

/**
 * Opens a tab right away (so pop-up blockers allow it) and points it at the
 * URL once the server returns one.
 */
function openTab() {
  const tab = window.open("about:blank", "_blank")
  return {
    go: (url: string) => (tab && !tab.closed ? (tab.location.href = url) : window.open(url, "_blank")),
    close: () => tab?.close(),
  }
}

export function ComposioCard(props: {
  status: IntegrationStatus["composio"]
  cliAvailable: boolean
  google: GoogleToolkit[]
  googleError: string | null
  toolkits: Toolkit[]
}) {
  const { status } = props
  const [error, setError] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<{ url: string; label: string } | null>(null)
  // Fresh from polling while connecting; otherwise what the page loaded.
  const [polled, setPolled] = useState<GoogleToolkit[] | null>(null)
  const connected = polled ?? props.google
  const [pending, start] = useTransition()
  const stop = useRef<() => void>(() => {})

  useEffect(() => () => stop.current(), [])

  /** Calls `check` every `every` ms until it says done, fails, or time runs out. */
  function poll(check: () => Promise<boolean | string>, every: number, until: number) {
    stop.current()
    let alive = true
    stop.current = () => {
      alive = false
      setWaiting(null)
    }
    const tick = async () => {
      if (!alive) return
      if (Date.now() > until) {
        setError("Didn't hear back in time. Try again.")
        return stop.current()
      }
      const res = await check().catch(() => false)
      if (!alive) return
      if (res === true) return stop.current()
      if (typeof res === "string") {
        setError(res)
        return stop.current()
      }
      setTimeout(tick, every)
    }
    setTimeout(tick, every)
  }

  function signIn() {
    setError(null)
    const tab = openTab()
    start(async () => {
      const res = await startComposioSignIn()
      if (!res.ok) {
        tab.close()
        return setError(res.error)
      }
      tab.go(res.url)
      setWaiting({ url: res.url, label: "Finish signing in on the Composio tab. This page updates by itself." })
      poll(async () => {
        const r = await finishComposioSignIn(res.id)
        return r.ok ? r.done : r.error
      }, 2000, res.expiresAt)
    })
  }

  function connect(t: Toolkit) {
    setError(null)
    const tab = openTab()
    start(async () => {
      const res = await connectGoogle(t.slug)
      if (!res.ok) {
        tab.close()
        return setError(res.error)
      }
      tab.go(res.url)
      setWaiting({ url: res.url, label: `Sign in to ${t.name} on the new tab with the council's Google account.` })
      poll(async () => {
        const r = await googleStatus()
        if (!r.ok) return r.error
        setPolled(r.connected)
        return r.connected.includes(t.slug)
      }, 3000, Date.now() + 5 * 60_000)
    })
  }

  const run = (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null)
    start(async () => {
      const res = await action()
      if (!res.ok) setError(res.error ?? "Something went wrong.")
    })
  }

  return (
    <Hud className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Composio</h2>
          <p className="text-sm text-muted">Reaches Google Drive and Docs for the council. Google sign-in is managed by Composio.</p>
        </div>
        <StatusDot on={!!status.source} />
      </div>

      {status.broken && (
        <p className="rounded-md border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-amber">
          The saved sign-in can&apos;t be read any more (the server secret changed). Sign in again.
        </p>
      )}

      {status.source ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-room/40 px-3 py-2.5">
          <span className="text-sm">
            {status.source === "env" ? "Using COMPOSIO_API_KEY from the server" : `Signed in as ${status.account || "Composio user"}`}
          </span>
          {status.source === "console" && (
            <Button variant="ghost" className="h-8 px-3 text-xs" disabled={pending} onClick={() => run(signOutComposio)}>
              Sign out
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button disabled={pending || !!waiting} onClick={signIn}>
            Sign in with Composio
          </Button>
          {props.cliAvailable && (
            <Button variant="outline" disabled={pending || !!waiting} onClick={() => run(adoptComposioCli)}>
              Use this computer&apos;s Composio login
            </Button>
          )}
        </div>
      )}

      {waiting && (
        <div className="flex flex-col gap-2 rounded-md border border-cyan/40 bg-cyan/5 px-3 py-2.5 text-sm">
          <span className="flex items-center gap-2">
            <span aria-hidden className="size-2 animate-pulse rounded-full bg-cyan" />
            {waiting.label}
          </span>
          <span className="flex gap-3 text-xs">
            <a href={waiting.url} target="_blank" rel="noreferrer" className="text-cyan underline">
              Open the page again
            </a>
            <button type="button" className="text-muted underline" onClick={() => stop.current()}>
              Cancel
            </button>
          </span>
        </div>
      )}

      {status.source && (
        <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
          {props.toolkits.map((t) => {
            const on = connected.includes(t.slug)
            return (
              <li key={t.slug} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
                <span>
                  <span className="flex items-center gap-2 font-medium">
                    <StatusDot on={on} />
                    {t.name}
                  </span>
                  <span className="text-xs text-muted">{t.use}</span>
                </span>
                {on ? (
                  <Button variant="ghost" className="h-8 px-3 text-xs" disabled={pending} onClick={() => {
                      setPolled(null)
                      run(() => disconnectGoogle(t.slug))
                    }}>
                    Disconnect
                  </Button>
                ) : (
                  <Button variant="outline" className="h-8 px-3 text-xs" disabled={pending || !!waiting} onClick={() => connect(t)}>
                    Connect
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {(error || props.googleError) && <p className="text-sm text-rose">{error ?? props.googleError}</p>}
    </Hud>
  )
}

export function StatusDot({ on }: { on: boolean }) {
  return (
    <span
      aria-label={on ? "Connected" : "Not connected"}
      className={cn("inline-block size-2.5 shrink-0 rounded-full", on ? "bg-mint shadow-[0_0_10px_var(--mint)]" : "bg-muted/40")}
    />
  )
}
