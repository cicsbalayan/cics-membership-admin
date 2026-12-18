"use client"

import { useFormStatus } from "react-dom"

import { removeAdmin } from "@/app/dashboard/admins/actions"
import { buttonStyles } from "@/components/ui"
import { cn } from "@/lib/utils"

function Submit({ name }: { name: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(buttonStyles.danger, "h-8 px-3 text-[13px]")}
      onClick={(e) => {
        if (!confirm(`Remove ${name} as an admin? They'll be signed out and lose access to this console.`)) {
          e.preventDefault()
        }
      }}
    >
      {pending ? "Removing…" : "Remove"}
    </button>
  )
}

export function RemoveAdminButton({ userId, name }: { userId: string; name: string }) {
  return (
    <form action={removeAdmin}>
      <input type="hidden" name="userId" value={userId} />
      <Submit name={name} />
    </form>
  )
}
