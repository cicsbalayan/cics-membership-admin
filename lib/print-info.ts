import type { PrintJobStatus } from "@/lib/db/print-schema"

/** Shared by the server and the console. */
export const PRINT_CHUNK_BYTES = 1024 * 1024
export const PRINT_MAX_BYTES = 20 * 1024 * 1024
/** Files are deleted an hour after upload, printed or not. */
export const PRINT_FILE_TTL_MS = 60 * 60 * 1000
/** Unfinished jobs a student may have per print desk. */
export const PRINT_ACTIVE_LIMIT = 3
export const PRINT_NOTE_MAX = 300
export const PRINT_REPLY_MAX = 300

export const PRINT_TYPES = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
} as const

export type PrintMime = keyof typeof PRINT_TYPES

export const printStatusLabels: Record<PrintJobStatus, string> = {
  sent: "Waiting",
  printing: "Printing",
  ready: "Ready for pickup",
  claimed: "Picked up",
  declined: "Declined",
  expired: "Expired",
}

/** Jobs the council still has to act on. */
export const ACTIVE_PRINT_STATUSES = ["sent", "printing", "ready"] as const satisfies readonly PrintJobStatus[]

/** "3.4 MB" */
export function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
