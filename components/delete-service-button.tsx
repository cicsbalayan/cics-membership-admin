"use client"

import { useState, useTransition } from "react"

import { deleteService } from "@/app/dashboard/services/actions"
import { Button } from "@/components/ui"

export function DeleteServiceButton({ id, requests }: { id: string; requests: number }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string>()

  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-rose">{error}</span>}
      <Button
        variant="danger"
        disabled={pending}
        onClick={() => {
          const extra = requests > 0 ? ` Its ${requests} request${requests === 1 ? "" : "s"} go with it.` : ""
          if (!confirm(`Delete this service? It disappears from the app.${extra} To keep it, set it to Hidden instead.`)) {
            return
          }
          startTransition(async () => setError((await deleteService(id)).error))
        }}
      >
        {pending ? "Deleting…" : "Delete service"}
      </Button>
    </span>
  )
}
