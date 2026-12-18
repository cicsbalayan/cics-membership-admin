"use client"

import { useActionState } from "react"
import Link from "next/link"

import { saveEvent } from "@/app/dashboard/ledger/event-actions"
import { FormError } from "@/components/ledger/notice"
import { Field, buttonStyles, inputStyles as inputClass } from "@/components/ui"
import type { LedgerFormState as FormState } from "@/lib/ledger/form-state"
import { cn } from "@/lib/utils"

export type EventDefaults = {
  id?: string
  name: string
  heldOn: string
  endsOn: string
  description: string
}

export function EventForm({
  defaults,
  maxDate,
  cancelHref,
}: {
  defaults: EventDefaults
  /** Last day of the current academic year. */
  maxDate: string
  cancelHref?: string
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEvent, {})
  const f = state.fields
  const editing = Boolean(defaults.id)

  return (
    <form action={action} className="flex flex-col gap-4" key={state.error ?? "fresh"}>
      <input type="hidden" name="id" value={defaults.id ?? ""} />
      {state.error && <FormError>{state.error}</FormError>}
      <Field label="Event name">
        <input
          name="name"
          required
          maxLength={120}
          placeholder="TECHQUEST: IT Fundamentals Challenge"
          defaultValue={f?.name ?? defaults.name}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts on">
          <input
            name="heldOn"
            type="date"
            required
            min="2010-08-01"
            max={maxDate}
            defaultValue={f?.heldOn ?? defaults.heldOn}
            className={inputClass}
          />
        </Field>
        <Field label="Ends on (optional)">
          <input
            name="endsOn"
            type="date"
            min="2010-08-01"
            defaultValue={f?.endsOn ?? defaults.endsOn}
            className={inputClass}
          />
        </Field>
      </div>
      <Field
        label="Description (optional)"
        hint="One or two sentences students see on C.L.E.A.R's event page."
      >
        <textarea
          name="description"
          maxLength={500}
          rows={3}
          defaultValue={f?.description ?? defaults.description}
          className={cn(inputClass, "h-auto py-2.5")}
        />
      </Field>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={buttonStyles.primary}>
          {pending ? "Saving…" : editing ? "Save changes" : "Add event"}
        </button>
        {cancelHref && (
          <Link href={cancelHref} className={buttonStyles.outline}>
            Cancel
          </Link>
        )}
      </div>
    </form>
  )
}
