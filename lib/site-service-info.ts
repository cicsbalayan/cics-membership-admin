import type { ServiceStatus } from "@/lib/db/schema"

/** Shared by the server (validation) and the console (forms and labels). */
export const SITE_TITLE_MAX = 60
export const SITE_DESCRIPTION_MAX = 220

/** Where the list shows. */
export const WEBSITE_URL = "https://cics-main-page.vercel.app"

/** The website draws these; keep in sync with cics-main-page's components/service-card.tsx. */
export const SITE_ICONS = [
  "support",
  "enrollment",
  "library",
  "photo",
  "learning",
  "guidance",
  "research",
  "finance",
  "calendar",
  "code",
  "chat",
  "announcement",
  "team",
  "print",
  "link",
] as const

export type SiteIcon = (typeof SITE_ICONS)[number]

export const siteIconLabels: Record<SiteIcon, string> = {
  support: "Headset (support)",
  enrollment: "Person + (sign-ups)",
  library: "Book",
  photo: "Photo editor",
  learning: "Graduation cap",
  guidance: "Lifebuoy (guidance)",
  research: "Flask (research)",
  finance: "Wallet (finance)",
  calendar: "Calendar (events)",
  code: "Code",
  chat: "Chat",
  announcement: "Megaphone",
  team: "Team",
  print: "Printer",
  link: "Link",
}

export const siteStatusHints: Record<ServiceStatus, string> = {
  live: "Listed on the website with an Open link.",
  paused: "Listed as Coming soon, without a link.",
  hidden: "Not on the website. Use it for drafts.",
}
