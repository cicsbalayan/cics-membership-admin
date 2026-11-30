"use server"

import { eq } from "drizzle-orm"
import { refresh, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { db } from "@/lib/db"
import { siteService } from "@/lib/db/site-schema"
import { siteServiceInput, type SiteServiceInput } from "@/lib/site-service-input"
import { SITE_SERVICES_TAG } from "@/lib/site-services"
import { requireAdmin } from "@/lib/session"

export type SiteServiceActionState = {
  error?: string
  /** Field name -> message, for the form. */
  fieldErrors?: Record<string, string>
  ok?: boolean
}

const uuid = z.uuid()

/** Creates a website service (id null) or updates one, then refreshes the public list. */
export async function saveSiteService(
  id: string | null,
  input: SiteServiceInput
): Promise<SiteServiceActionState> {
  const session = await requireAdmin()
  const parsed = siteServiceInput.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "")
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message
    }
    return { error: "Check the highlighted fields.", fieldErrors }
  }

  if (id === null) {
    const [row] = await db
      .insert(siteService)
      .values({ ...parsed.data, createdBy: session.user.id })
      .returning({ id: siteService.id })
    updateTag(SITE_SERVICES_TAG)
    redirect(`/dashboard/website/${row.id}?saved=1`)
  }

  if (!uuid.safeParse(id).success) return { error: "Service not found." }
  const updated = await db
    .update(siteService)
    .set(parsed.data)
    .where(eq(siteService.id, id))
    .returning({ id: siteService.id })
  if (updated.length === 0) return { error: "Service not found." }
  updateTag(SITE_SERVICES_TAG)
  refresh()
  return { ok: true }
}

export async function deleteSiteService(id: string): Promise<SiteServiceActionState> {
  await requireAdmin()
  if (!uuid.safeParse(id).success) return { error: "Service not found." }
  await db.delete(siteService).where(eq(siteService.id, id))
  updateTag(SITE_SERVICES_TAG)
  redirect("/dashboard/website")
}
