"use server"

import { eq } from "drizzle-orm"
import { refresh, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { db } from "@/lib/db"
import { faq } from "@/lib/db/faq-schema"
import { FAQS_TAG, faqInput, type FaqInput } from "@/lib/faqs"
import { requireAdmin } from "@/lib/session"

export type FaqActionState = {
  error?: string
  fieldErrors?: Record<string, string>
  ok?: boolean
}

const uuid = z.uuid()

/** Creates a question (id null) or updates one, then refreshes the app's list. */
export async function saveFaq(id: string | null, input: FaqInput): Promise<FaqActionState> {
  const session = await requireAdmin()
  const parsed = faqInput.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "")
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message
    }
    return { error: "Check the highlighted fields.", fieldErrors }
  }
  const values = { ...parsed.data, updatedBy: session.user.id }

  if (id === null) {
    const [row] = await db.insert(faq).values(values).returning({ id: faq.id })
    updateTag(FAQS_TAG)
    redirect(`/dashboard/faqs/${row.id}?saved=1`)
  }

  if (!uuid.safeParse(id).success) return { error: "Question not found." }
  const updated = await db.update(faq).set(values).where(eq(faq.id, id)).returning({ id: faq.id })
  if (updated.length === 0) return { error: "Question not found." }
  updateTag(FAQS_TAG)
  refresh()
  return { ok: true }
}

export async function deleteFaq(id: string): Promise<FaqActionState> {
  await requireAdmin()
  if (!uuid.safeParse(id).success) return { error: "Question not found." }
  await db.delete(faq).where(eq(faq.id, id))
  updateTag(FAQS_TAG)
  redirect("/dashboard/faqs")
}
