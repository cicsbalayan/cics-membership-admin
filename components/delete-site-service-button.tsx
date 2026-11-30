"use client"

import { useState, useTransition } from "react"

import { deleteSiteService } from "@/app/dashboard/website/actions"
import { Button } from "@/components/ui"

export function DeleteSiteServiceButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string>()

  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-rose">{error}</span>}
      <Button
        variant="danger"
        disabled={pending}
        onClick={() => {
          if (!confirm("Delete this service? It disappears from the website. To keep it, set it to Hidden instead.")) {
            return
          }
          startTransition(async () => setError((await deleteSiteService(id)).error))
        }}
      >
        {pending ? "Deleting…" : "Delete service"}
      </Button>
    </span>
  )
}
