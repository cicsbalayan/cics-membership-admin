import { z } from "zod"

import { SITE_DESCRIPTION_MAX, SITE_ICONS, SITE_TITLE_MAX } from "@/lib/site-service-info"

/** A full https:// link, or a page on the website itself such as /membership. */
export function isSiteLink(url: string) {
  if (/^\/(?!\/)\S*$/.test(url)) return true
  try {
    return ["https:", "http:"].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

/** What an admin saves from the Website services page. An empty link is stored as null. */
export const siteServiceInput = z
  .object({
    title: z.string().trim().min(3, "Add a title.").max(SITE_TITLE_MAX),
    description: z.string().trim().min(3, "Add a short description.").max(SITE_DESCRIPTION_MAX),
    icon: z.enum(SITE_ICONS),
    url: z
      .string()
      .trim()
      .max(500)
      .default("")
      .refine((u) => u === "" || isSiteLink(u), "Use a full link starting with https://, or a site page like /membership.")
      .transform((u) => u || null),
    status: z.enum(["live", "paused", "hidden"]),
    position: z.coerce.number().int().min(0).max(99).default(0),
  })
  .superRefine((v, ctx) => {
    if (v.status === "live" && !v.url) {
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "A live service needs a link. To list it without one, set it to Paused (Coming soon).",
      })
    }
  })

export type SiteServiceInput = z.input<typeof siteServiceInput>
