"use server"

import { eq, sql } from "drizzle-orm"
import { redirect } from "next/navigation"
import { after } from "next/server"
import { z } from "zod"

import { db } from "@/lib/db"
import { ledgerAuditLog as auditLog, ledgerEvent as event } from "@/lib/db/ledger-schema"
import {
  FIRST_ACADEMIC_YEAR,
  academicYearOf,
  currentAcademicYear,
  formatDate,
  isIsoDate,
  yearRange,
} from "@/lib/ledger/calendar"
import type { LedgerFormState as FormState } from "@/lib/ledger/form-state"
import { refreshPublicLedger } from "@/lib/ledger/public-sync"
import { getEvent } from "@/lib/ledger/queries"
import { requireAdmin } from "@/lib/session"

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => (v === "" ? null : v))

const eventInput = z.object({
  id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  name: z
    .string()
    .trim()
    .min(3, "Give the event a name of at least 3 characters.")
    .max(120, "Keep the name under 120 characters."),
  heldOn: z.string().refine(isIsoDate, "Pick the date the event starts."),
  endsOn: z
    .string()
    .refine((v) => v === "" || isIsoDate(v), "Pick a valid end date or leave it blank.")
    .transform((v) => v || null),
  description: optional(500),
})

export async function saveEvent(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireAdmin()
  const raw = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""])
  )
  const fail = (error: string): FormState => ({ error, fields: raw })

  const parsed = eventInput.safeParse(raw)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.")
  const input = parsed.data

  const earliest = yearRange(FIRST_ACADEMIC_YEAR).from
  const latest = yearRange(currentAcademicYear()).to
  if (input.heldOn < earliest || input.heldOn > latest) {
    return fail(`Pick a start date between ${formatDate(earliest)} and ${formatDate(latest)}.`)
  }
  if (input.endsOn && input.endsOn < input.heldOn) {
    return fail("The end date can't be before the start date.")
  }

  const values = {
    name: input.name,
    heldOn: input.heldOn,
    endsOn: input.endsOn,
    description: input.description,
  }
  const actor = { actorId: session.user.id, actorName: session.user.name }

  if (input.id) {
    const before = await getEvent(input.id)
    if (!before) return fail("This event no longer exists. It may have been deleted.")
    await db.batch([
      db
        .update(event)
        .set({ ...values, updatedAt: sql`now()` })
        .where(eq(event.id, input.id)),
      db.insert(auditLog).values({
        ...actor,
        action: "update_event",
        summary: `Edited event "${before.name}" (${formatDate(before.heldOn)})`,
        before: {
          name: before.name,
          heldOn: before.heldOn,
          endsOn: before.endsOn,
          description: before.description,
        },
        after: values,
      }),
    ])
  } else {
    await db.batch([
      db.insert(event).values({ ...values, createdBy: session.user.id }),
      db.insert(auditLog).values({
        ...actor,
        action: "create_event",
        summary: `Added event "${values.name}" (${formatDate(values.heldOn)})`,
        after: values,
      }),
    ])
  }

  after(refreshPublicLedger)
  redirect(
    `/dashboard/ledger/events?year=${academicYearOf(input.heldOn)}&saved=${input.id ? "updated" : "added"}`
  )
}

export async function deleteEvent(formData: FormData) {
  const session = await requireAdmin()
  const id = z.uuid().safeParse(formData.get("id"))
  if (!id.success) redirect("/dashboard/ledger/events")

  const before = await getEvent(id.data)
  if (before) {
    // Linked transactions stay in the ledger; their event link is cleared.
    await db.batch([
      db.delete(event).where(eq(event.id, id.data)),
      db.insert(auditLog).values({
        actorId: session.user.id,
        actorName: session.user.name,
        action: "delete_event",
        summary: `Deleted event "${before.name}" (${formatDate(before.heldOn)}). Its transactions were kept without an event.`,
        before: {
          name: before.name,
          heldOn: before.heldOn,
          endsOn: before.endsOn,
          description: before.description,
        },
      }),
    ])
    after(refreshPublicLedger)
    redirect(`/dashboard/ledger/events?year=${before.academicYear}&saved=deleted`)
  }
  redirect("/dashboard/ledger/events")
}
