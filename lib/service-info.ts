import type {
  ServiceAudience,
  ServiceKind,
  ServiceRequestStatus,
  ServiceStatus,
} from "@/lib/db/schema"

/** Shared by the server (validation) and the console (forms and labels). */
export const SERVICE_TITLE_MAX = 60
export const SERVICE_SUMMARY_MAX = 140
export const SERVICE_DETAILS_MAX = 2000
export const REQUEST_MESSAGE_MAX = 1000
export const REQUEST_REPLY_MAX = 500

/** The app draws these; keep in sync with cics-membership-app's service-icon.tsx. */
export const SERVICE_ICONS = [
  "spark",
  "print",
  "book",
  "calendar",
  "tag",
  "tool",
  "chat",
  "link",
] as const

export type ServiceIcon = (typeof SERVICE_ICONS)[number]

export const iconLabels: Record<ServiceIcon, string> = {
  spark: "Spark (general)",
  print: "Printer",
  book: "Book",
  calendar: "Calendar",
  tag: "Tag (perks)",
  tool: "Wrench (equipment)",
  chat: "Chat",
  link: "Link",
}

export const kindLabels: Record<ServiceKind, string> = {
  info: "Info",
  link: "Link",
  request: "Request desk",
}

export const kindHints: Record<ServiceKind, string> = {
  info: "Details only, e.g. a member discount and how to claim it.",
  link: "Opens a page, e.g. a Google Drive folder or a form.",
  request: "Students send the council a request and get your reply in their inbox.",
}

export const audienceLabels: Record<ServiceAudience, string> = {
  everyone: "Every student",
  members: "Active members only",
}

export const statusLabels: Record<ServiceStatus, string> = {
  live: "Live",
  paused: "Paused",
  hidden: "Hidden",
}

export const statusHints: Record<ServiceStatus, string> = {
  live: "Listed in the app and usable.",
  paused: "Listed in the app but switched off.",
  hidden: "Not in the app. Use it for drafts.",
}

export const requestStatusLabels: Record<ServiceRequestStatus, string> = {
  open: "Open",
  done: "Done",
  declined: "Declined",
}
