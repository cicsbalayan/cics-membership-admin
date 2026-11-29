import type { NotificationAudience, NotificationKind } from "@/lib/db/schema"

/** Shared by the server (validation) and the composer (counters). */
export const TITLE_MAX = 80
export const BODY_MAX = 1000

export const kindLabels: Record<NotificationKind, string> = {
  announcement: "Announcement",
  update: "Update",
  membership: "Membership",
}

export const audienceLabels: Record<NotificationAudience, string> = {
  everyone: "Everyone",
  members: "Active members",
  direct: "Specific students",
}
