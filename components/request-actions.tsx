"use client"

import { useState, useTransition } from "react"

import { resolveRequest } from "@/app/dashboard/services/actions"
import { Button } from "@/components/ui"
import { REQUEST_REPLY_MAX } from "@/lib/service-info"

/** Reply to an open request and close it. The student gets the reply in their inbox. */
export function RequestActions({ id }: { id: string }) {
  const [reply, setReply] = useState("")
  const [error, setError] = useState<string>()
  const [pending, startTransition] = useTransition()

  function resolve(status: "done" | "declined") {
    setError(undefined)
    startTransition(async () => {
      const result = await resolveRequest(id, { status, reply })
      if (result.error) setError(result.error)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        maxLength={REQUEST_REPLY_MAX}
        rows={2}
        placeholder="Reply to the student (needed when declining), e.g. Ready for pickup at the council office."
        className="rounded-md border border-line-strong bg-room/60 p-3 text-sm outline-none placeholder:text-muted/60 focus:border-cyan/70 focus:ring-2 focus:ring-cyan/20"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="approve" className="h-8 px-3 text-xs" disabled={pending} onClick={() => resolve("done")}>
          {pending ? "Saving…" : "Mark done"}
        </Button>
        <Button variant="danger" className="h-8 px-3 text-xs" disabled={pending} onClick={() => resolve("declined")}>
          Decline
        </Button>
        {error && <span className="text-xs text-rose">{error}</span>}
      </div>
    </div>
  )
}
