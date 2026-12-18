"use client"

import { useActionState } from "react"

import { changePassword } from "@/app/dashboard/account/actions"
import { FormError } from "@/components/ledger/notice"
import { Field, buttonStyles, inputStyles } from "@/components/ui"
import type { LedgerFormState as FormState } from "@/lib/ledger/form-state"

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {})
  return (
    <form action={action} className="flex flex-col gap-4" key={state.error ?? "fresh"}>
      {state.error && <FormError>{state.error}</FormError>}
      <Field label="Current password">
        <input name="currentPassword" type="password" required autoComplete="current-password" className={inputStyles} />
      </Field>
      <Field label="New password" hint="At least 10 characters.">
        <input
          name="newPassword"
          type="password"
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className={inputStyles}
        />
      </Field>
      <Field label="Confirm new password">
        <input name="confirmPassword" type="password" required autoComplete="new-password" className={inputStyles} />
      </Field>
      <button type="submit" disabled={pending} className={buttonStyles.primary}>
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  )
}
