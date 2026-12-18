"use client"

import { useFormStatus } from "react-dom"

import { deleteEvent } from "@/app/dashboard/ledger/event-actions"
import { deleteTransaction } from "@/app/dashboard/ledger/transaction-actions"
import { buttonStyles } from "@/components/ui"
import { cn } from "@/lib/utils"

const small = "h-8 px-3 text-[13px]"

function Submit({ confirmText }: { confirmText: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(buttonStyles.danger, small)}
      onClick={(e) => {
        if (!confirm(confirmText)) e.preventDefault()
      }}
    >
      {pending ? "Deleting…" : "Delete"}
    </button>
  )
}

export function DeleteTransactionButton({ id, description }: { id: string; description: string }) {
  return (
    <form action={deleteTransaction}>
      <input type="hidden" name="id" value={id} />
      <Submit
        confirmText={`Delete "${description}"? It disappears from the public ledger. The deletion is kept in Activity.`}
      />
    </form>
  )
}

export function DeleteEventButton({ id, name, count }: { id: string; name: string; count: number }) {
  const tagged =
    count === 0
      ? ""
      : ` Its ${count === 1 ? "transaction stays" : `${count} transactions stay`} in the ledger without an event.`
  return (
    <form action={deleteEvent}>
      <input type="hidden" name="id" value={id} />
      <Submit confirmText={`Delete the event "${name}"?${tagged}`} />
    </form>
  )
}
