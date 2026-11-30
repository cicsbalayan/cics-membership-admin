import "server-only"

import { asc, eq } from "drizzle-orm"
import { cacheLife, cacheTag } from "next/cache"
import { z } from "zod"

import { db } from "@/lib/db"
import { faq } from "@/lib/db/faq-schema"
import { FAQ_ANSWER_MAX, FAQ_CATEGORY_MAX, FAQ_QUESTION_MAX } from "@/lib/faq-info"

/** Cache tag for getPublishedFaqs(); every change in the console must call updateTag(FAQS_TAG). */
export const FAQS_TAG = "faqs"

/** What an admin saves on the FAQs page. */
export const faqInput = z.object({
  question: z.string().trim().min(5, "Write the question.").max(FAQ_QUESTION_MAX),
  answer: z.string().trim().min(3, "Write the answer.").max(FAQ_ANSWER_MAX),
  category: z.string().trim().max(FAQ_CATEGORY_MAX).default(""),
  published: z.boolean(),
  position: z.coerce.number().int().min(0).max(99).default(0),
})

export type FaqInput = z.input<typeof faqInput>

/**
 * Published questions in the council's order, for the app's Help & FAQs
 * screen. Cached, so opening the screen doesn't wake the database.
 */
export async function getPublishedFaqs() {
  "use cache"
  cacheTag(FAQS_TAG)
  cacheLife("hours")
  const rows = await db
    .select({ id: faq.id, question: faq.question, answer: faq.answer, category: faq.category })
    .from(faq)
    .where(eq(faq.published, true))
    .orderBy(asc(faq.position), asc(faq.createdAt))
  return rows
}

/** Console list: drafts too. Uncached. */
export async function listFaqs() {
  return db.select().from(faq).orderBy(asc(faq.position), asc(faq.createdAt))
}

export async function getFaq(id: string) {
  if (!z.uuid().safeParse(id).success) return null
  return (await db.query.faq.findFirst({ where: eq(faq.id, id) })) ?? null
}
