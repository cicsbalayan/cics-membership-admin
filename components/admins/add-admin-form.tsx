"use client"

import { useActionState } from "react"

import { addAdmin } from "@/app/dashboard/admins/actions"
import { FormError } from "@/components/ledger/notice"
import { Field, buttonStyles, inputStyles } from "@/components/ui"
import type { LedgerFormState as FormState } from "@/lib/ledger/form-state"

export function AddAdminForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addAdmin, {})
  return (
    <form action={action} className="flex flex-col gap-4" key={state.error ?? "fresh"}>
      {state.error && <FormError>{state.error}</FormError>}
      <Field label="Full name">
        <input name="name" required maxLength={80} defaultValue={state.fields?.name} className={inputStyles} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" required defaultValue={state.fields?.email} className={inputStyles} />
      </Field>
      <Field
        label="Temporary password"
        hint="At least 10 characters. Ignored if the email already has an account: they keep their own password."
      >
        <input
          name="password"
          type="password"
          required
          minLength={10}
          autoComplete="new-password"
          className={inputStyles}
        />
      </Field>
      <button type="submit" disabled={pending} className={buttonStyles.primary}>
        {pending ? "Adding…" : "Add admin"}
      </button>
    </form>
  )
}
