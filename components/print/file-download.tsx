"use client"

import { useState } from "react"

import { Button } from "@/components/ui"

/**
 * Fetches a print file piece by piece (Vercel caps each response at 4.5 MB),
 * joins it in the browser and opens it in a new tab, where it can be printed.
 */
export function FileDownload({ fileId, name }: { fileId: string; name: string }) {
  const [state, setState] = useState<{ busy?: boolean; progress?: string; error?: string }>({})

  async function load() {
    setState({ busy: true, progress: "Starting…" })
    // Open the tab now, while the click still counts, or the browser blocks it.
    const tab = window.open("", "_blank")
    try {
      const part = async (n: number) => {
        const res = await fetch(`/api/admin/print/files/${fileId}?part=${n}`, { cache: "no-store" })
        if (!res.ok) throw new Error(res.status === 404 ? "This file expired." : "Couldn't download the file.")
        return res
      }
      const first = await part(0)
      const total = Number(first.headers.get("X-File-Chunks") ?? 1)
      const type = first.headers.get("X-File-Type") ?? "application/octet-stream"
      const parts: ArrayBuffer[] = [await first.arrayBuffer()]
      for (let n = 1; n < total; n++) {
        setState({ busy: true, progress: `${Math.round((n / total) * 100)}%` })
        parts.push(await (await part(n)).arrayBuffer())
      }
      const url = URL.createObjectURL(new Blob(parts, { type }))
      if (tab) {
        tab.location.href = url
      } else {
        const a = document.createElement("a")
        a.href = url
        a.download = name
        a.click()
      }
      setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000)
      setState({})
    } catch (e) {
      tab?.close()
      setState({ error: e instanceof Error ? e.message : "Couldn't download the file." })
    }
  }

  return (
    <span className="flex flex-wrap items-center gap-3">
      <Button type="button" onClick={load} disabled={state.busy}>
        {state.busy ? `Opening… ${state.progress ?? ""}` : "Open file to print"}
      </Button>
      {state.error && <span className="text-sm text-rose">{state.error}</span>}
    </span>
  )
}
