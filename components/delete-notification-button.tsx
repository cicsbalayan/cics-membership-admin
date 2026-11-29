"use client"

import { useState, useTransition } from "react"

import { deleteNotification } from "@/app/dashboard/notifications/actions"
import { buttonStyles } from "@/components/ui"
import { cn } from "@/lib/utils"

export function DeleteNotificationButton({ id }: { id: string }) {
  const [deleting, startDelete] = useTransition()
  const [error, setError] = useState<string>()

  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-rose">{error}</span>}
      <button
        type="button"
        disabled={deleting}
        onClick={() => {
          if (!confirm("Delete this notification? It disappears from every student's inbox.")) {
            return
          }
          startDelete(async () => setError((await deleteNotification(id)).error))
        }}
        className={cn(buttonStyles.ghost, "h-8 px-2.5 text-xs hover:text-rose")}
      >
        {deleting ? "Deleting…" : "Delete"}
      </button>
    </span>
  )
}
