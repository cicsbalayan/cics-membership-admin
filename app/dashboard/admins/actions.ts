"use server"

import { eq } from "drizzle-orm"
import { APIError } from "better-auth/api"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { z } from "zod"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { ledgerAuditLog } from "@/lib/db/ledger-schema"
import { membership, user } from "@/lib/db/schema"
import type { LedgerFormState as FormState } from "@/lib/ledger/form-state"
import { requireAdmin } from "@/lib/session"

/*
 * Console admins manage members, services and the council ledger. Adding or
 * removing one is written to the ledger's activity log, as C.L.E.A.R's old
 * admin site did, since admins can change the public ledger.
 */

const adminInput = z.object({
  name: z.string().trim().min(2, "Enter their full name.").max(80),
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  password: z
    .string()
    .min(10, "Use a temporary password of at least 10 characters.")
    .max(128),
})

export async function addAdmin(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireAdmin()
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  }
  const fields = { name: raw.name, email: raw.email }
  const parsed = adminInput.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form.", fields }
  const actor = { actorId: session.user.id, actorName: session.user.name }

  // An officer often already has an account (their school email from the
  // app). Make that account an admin; it keeps its own password.
  const [existing] = await db
    .select({ id: user.id, name: user.name, role: user.role })
    .from(user)
    .where(eq(user.email, parsed.data.email))
    .limit(1)

  try {
    if (existing) {
      if (existing.role === "admin") return { error: `${existing.name} is already an admin.`, fields }
      await auth.api.setRole({ body: { userId: existing.id, role: "admin" }, headers: await headers() })
      await db.insert(ledgerAuditLog).values({
        ...actor,
        action: "add_admin",
        summary: `Made ${existing.name} (${parsed.data.email}) an admin`,
      })
    } else {
      const { user: created } = await auth.api.createUser({
        body: { ...parsed.data, role: "admin" },
        headers: await headers(),
      })
      await db.insert(ledgerAuditLog).values({
        ...actor,
        action: "add_admin",
        summary: `Added admin ${created.name} (${created.email})`,
      })
    }
  } catch (error) {
    return {
      error: error instanceof APIError ? error.message : "Couldn't add the admin. Try again.",
      fields,
    }
  }
  redirect(`/dashboard/admins?added=${existing ? "existing" : "new"}`)
}

/**
 * Takes away admin access. A student who was also an admin keeps their
 * account and membership; an admin-only account is deleted. Either way they
 * are signed out everywhere.
 */
export async function removeAdmin(formData: FormData) {
  const session = await requireAdmin()
  const userId = String(formData.get("userId") ?? "")
  if (!userId || userId === session.user.id) redirect("/dashboard/admins")

  const [target] = await db
    .select({ name: user.name, email: user.email, role: user.role })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)
  if (target?.role === "admin") {
    const [member] = await db
      .select({ id: membership.id })
      .from(membership)
      .where(eq(membership.userId, userId))
      .limit(1)
    const h = await headers()
    if (member) {
      await auth.api.setRole({ body: { userId, role: "user" }, headers: h })
      await auth.api.revokeUserSessions({ body: { userId }, headers: h })
    } else {
      await auth.api.removeUser({ body: { userId }, headers: h })
    }
    await db.insert(ledgerAuditLog).values({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "remove_admin",
      summary: `Removed admin ${target.name} (${target.email})${member ? "; their membership stays" : ""}`,
    })
  }
  redirect("/dashboard/admins?removed=1")
}
