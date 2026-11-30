"use client"

import { useState, useTransition } from "react"

import { setPrintStatus, type PrintActionState } from "@/app/dashboard/print/actions"
import { Button } from "@/components/ui"
import type { PrintJobStatus } from "@/lib/db/print-schema"
import { PRINT_REPLY_MAX } from "@/lib/print-info"

const actions: Record<PrintJobStatus, { to: PrintJobStatus; label: string; variant: "primary" | "approve" | "danger" | "outline" }[]> = {
  sent: [
    { to: "printing", label: "Start printing", variant: "primary" },
    { to: "ready", label: "Mark ready for pickup", variant: "approve" },
    { to: "declined", label: "Decline", variant: "danger" },
  ],
  printing: [
    { to: "ready", label: "Mark ready for pickup", variant: "approve" },
    { to: "declined", label: "Decline", variant: "danger" },
  ],
  ready: [
    { to: "claimed", label: "Picked up and paid", variant: "approve" },
    { to: "declined", label: "Decline", variant: "danger" },
  ],
  claimed: [],
  declined: [],
  expired: [],
}

/** Status buttons, with an optional message that goes out with Ready and Declined. */
export function JobActions({ id, status }: { id: string; status: PrintJobStatus }) {
  const [reply, setReply] = useState("")
  const [state, setState] = useState<PrintActionState>({})
  const [pending, startTransition] = useTransition()
  const options = actions[status]
  if (options.length === 0) return null

  return (
    <div className="flex flex-col gap-3">
      <textarea
        value={reply}
        maxLength={PRINT_REPLY_MAX}
        rows={2}
        onChange={(e) => setReply(e.target.value)}
        placeholder="Message to the student (needed to decline), e.g. Pick it up after 3 PM."
        className="rounded-md border border-line-strong bg-room/60 p-3 text-sm outline-none placeholder:text-muted/60 focus:border-cyan/70 focus:ring-2 focus:ring-cyan/20"
      />
      <div className="flex flex-wrap items-center gap-2">
        {options.map((a) => (
          <Button
            key={a.to}
            type="button"
            variant={a.variant}
            disabled={pending}
            onClick={() => startTransition(async () => setState(await setPrintStatus(id, a.to, reply)))}
          >
            {a.label}
          </Button>
        ))}
        {pending && <span className="text-sm text-muted">Saving…</span>}
        {state.error && <span className="text-sm text-rose">{state.error}</span>}
      </div>
    </div>
  )
}
