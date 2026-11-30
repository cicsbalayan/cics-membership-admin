import "server-only"

import { asc, eq, ne } from "drizzle-orm"
import { cacheLife, cacheTag } from "next/cache"

import { db } from "@/lib/db"
import { siteService } from "@/lib/db/site-schema"

/** Cache tag for getSiteServices(); every change in the console must call updateTag(SITE_SERVICES_TAG). */
export const SITE_SERVICES_TAG = "site-services"

/**
 * What the website lists, in the council's order. `href` is null for
 * paused services, which the website shows as "Coming soon". Cached, so the
 * website checking every minute never wakes the database.
 */
export async function getSiteServices() {
  "use cache"
  cacheTag(SITE_SERVICES_TAG)
  cacheLife("hours")
  const rows = await db
    .select()
    .from(siteService)
    .where(ne(siteService.status, "hidden"))
    .orderBy(asc(siteService.position), asc(siteService.createdAt))
  return rows.map((s) => ({
    id: s.id,
    title: s.title,
    description: s.description,
    icon: s.icon,
    href: s.status === "live" ? s.url : null,
  }))
}

export type PublicSiteService = Awaited<ReturnType<typeof getSiteServices>>[number]

/** Console list: every website service, hidden ones too. Uncached. */
export async function listSiteServices() {
  return db
    .select()
    .from(siteService)
    .orderBy(asc(siteService.position), asc(siteService.createdAt))
}

export async function getSiteService(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  return (await db.query.siteService.findFirst({ where: eq(siteService.id, id) })) ?? null
}
