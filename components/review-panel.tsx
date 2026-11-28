"use client"

import { useActionState, useState, useTransition } from "react"

import {
  approveMembership,
  rejectMembership,
  type ActionState,
} from "@/app/dashboard/actions"
import { Button, buttonStyles } from "@/components/ui"
import type { MembershipStatus } from "@/lib/db/schema"
import { cn } from "@/lib/utils"

export function ReviewPanel({
  id,
  status,
}: {
  id: string
  status: MembershipStatus
}) {
  const [approving, startApprove] = useTransition()
  const [approveResult, setApproveResult] = useState<ActionState>({})
  const [rejectState, reject, rejecting] = useActionState(
    rejectMembership.bind(null, id),
    {}
  )
  const [showReject, setShowReject] = useState(false)

  const canApprove = status !== "approved"
  const rejectLabel = status === "approved" ? "Revoke membership" : "Reject"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {canApprove && (
          <Button
            variant="approve"
            disabled={approving}
            onClick={() =>
              startApprove(async () => setApproveResult(await approveMembership(id)))
            }
          >
            {approving ? "Approving…" : status === "rejected" ? "Approve anyway" : "Approve"}
          </Button>
        )}
        {status !== "rejected" && !showReject && (
          <Button variant="danger" onClick={() => setShowReject(true)}>
            {rejectLabel}
          </Button>
        )}
      </div>
      {approveResult.error && <p className="text-sm text-rose">{approveResult.error}</p>}

      {showReject && status !== "rejected" && (
        <form action={reject} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="readout text-[11px] text-muted">
              Reason (the student sees this)
            </span>
            <textarea
              name="note"
              required
              rows={3}
              placeholder="e.g. SR code doesn't match our records. Please check and resubmit."
              className="rounded-md border border-line-strong bg-room/60 p-3 text-sm outline-none focus:border-cyan/70 focus:ring-2 focus:ring-cyan/20"
            />
          </label>
          {rejectState.error && <p className="text-sm text-rose">{rejectState.error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={rejecting} className={buttonStyles.danger}>
              {rejecting ? "Saving…" : rejectLabel}
            </button>
            <button
              type="button"
              onClick={() => setShowReject(false)}
              className={cn(buttonStyles.ghost)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
