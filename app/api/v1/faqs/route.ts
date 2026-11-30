import { getPublishedFaqs } from "@/lib/faqs"

/**
 * GET -> { faqs: [{ id, question, answer, category }] } for the app's
 * Help & FAQs screen. Public and served from the cache; saving on the FAQs
 * page refreshes it right away.
 */
export async function GET() {
  return Response.json({ faqs: await getPublishedFaqs() })
}
