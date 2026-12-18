"use server"

import { APIError } from "better-auth/api"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { z } from "zod"

import { auth } from "@/lib/auth"
import type { LedgerFormState as FormState } from "@/lib/ledger/form-state"
import { requireAdmin } from "@/lib/session"

const passwordInput = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(10, "Use at least 10 characters.").max(128),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "The new passwords don't match.",
  })

/** Changes the signed-in admin's password and signs out their other sessions. */
export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin()
  const parsed = passwordInput.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    })
  } catch (error) {
    return {
      error:
        error instanceof APIError && /password/i.test(error.message)
          ? "Your current password is incorrect."
          : "Couldn't change the password. Try again.",
    }
  }
  redirect("/dashboard/account?changed=1")
}
