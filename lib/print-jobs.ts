import "server-only"

import { and, count, desc, eq, inArray, ne } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/lib/db"
import { printFile, printJob, type PrintJob } from "@/lib/db/print-schema"
import { service, type ServicePricing } from "@/lib/db/schema"
import { isActiveMember } from "@/lib/notifications"
import { ACTIVE_PRINT_STATUSES, PRINT_ACTIVE_LIMIT, PRINT_NOTE_MAX } from "@/lib/print-info"
import { PAGE_RANGE_MAX, PRINT_MAX_COPIES, countRange, quotePrint } from "@/lib/print-pricing"

/** What the app sends with a print job. The price is always worked out here. */
export const printInput = z.object({
  fileId: z.uuid("Upload the file first."),
  option: z.string().trim().min(1, "Pick a print option.").max(60),
  copies: z.coerce
    .number()
    .int()
    .min(1, "Print at least one copy.")
    .max(PRINT_MAX_COPIES, `Print at most ${PRINT_MAX_COPIES} copies at a time.`),
  pageRange: z.string().trim().max(PAGE_RANGE_MAX, "Shorten the page range.").default(""),
  note: z.string().trim().max(PRINT_NOTE_MAX, `Keep the note under ${PRINT_NOTE_MAX} characters.`).default(""),
})

/** A job still waiting when its file runs out counts as expired, even before the clean-up runs. */
export function effectiveStatus(j: Pick<PrintJob, "status" | "fileExpiresAt">, now = new Date()) {
  return j.status === "sent" && j.fileExpiresAt <= now ? ("expired" as const) : j.status
}

/** The shape the app receives. */
export function toClientJob(j: PrintJob) {
  return {
    id: j.id,
    fileName: j.fileName,
    filePages: j.filePages,
    pageRange: j.pageRange,
    pages: j.pages,
    copies: j.copies,
    option: j.option,
    unitPrice: j.unitPrice,
    unitDiscount: j.unitDiscount,
    total: j.total,
    member: j.member,
    note: j.note,
    status: effectiveStatus(j),
    reply: j.reply,
    fileExpiresAt: j.fileExpiresAt.toISOString(),
    fileAvailable: !!j.fileId && j.fileExpiresAt > new Date(),
    createdAt: j.createdAt.toISOString(),
    updatedAt: j.updatedAt.toISOString(),
  }
}

export type ClientPrintJob = ReturnType<typeof toClientJob>

/** A student's latest jobs at one print desk. */
export async function printJobsFor(userId: string, serviceId: string) {
  const rows = await db
    .select()
    .from(printJob)
    .where(and(eq(printJob.userId, userId), eq(printJob.serviceId, serviceId)))
    .orderBy(desc(printJob.createdAt))
    .limit(20)
  return rows.map(toClientJob)
}

/** Works out a job's pages and price from a price list. */
export function priceJob(
  pricing: ServicePricing | null,
  input: { option: string; copies: number; pageRange: string; filePages: number; member: boolean }
) {
  const rate = pricing?.rates.find((r) => r.label === input.option)
  if (!rate) return { ok: false as const, error: "That print option isn't offered anymore." }
  const range = countRange(input.pageRange, input.filePages)
  if (!range.ok) return { ok: false as const, error: range.error }
  const quote = quotePrint({ rate, pages: range.pages, copies: input.copies, member: input.member })
  return { ok: true as const, quote }
}

type SendResult =
  | { ok: true; job: ClientPrintJob }
  | { ok: false; status: number; error: string }

/** A student sends an uploaded file to a print desk. */
export async function sendPrintJob(
  userId: string,
  serviceId: string,
  input: z.infer<typeof printInput>
): Promise<SendResult> {
  if (!z.uuid().safeParse(serviceId).success) {
    return { ok: false, status: 404, error: "That print desk isn't available." }
  }
  const [desk, member] = await Promise.all([
    db.query.service.findFirst({ where: and(eq(service.id, serviceId), ne(service.status, "hidden")) }),
    isActiveMember(userId),
  ])
  if (!desk || desk.kind !== "print") {
    return { ok: false, status: 404, error: "That print desk isn't available." }
  }
  if (desk.audience === "members" && !member) {
    return { ok: false, status: 403, error: "This print desk is for active CICS members only." }
  }
  if (desk.status !== "live") {
    return { ok: false, status: 409, error: "The council paused printing for now." }
  }

  const [{ active }] = await db
    .select({ active: count() })
    .from(printJob)
    .where(
      and(
        eq(printJob.userId, userId),
        eq(printJob.serviceId, serviceId),
        inArray(printJob.status, [...ACTIVE_PRINT_STATUSES])
      )
    )
  if (active >= PRINT_ACTIVE_LIMIT) {
    return {
      ok: false,
      status: 429,
      error: `You already have ${PRINT_ACTIVE_LIMIT} print jobs in progress. Pick those up first.`,
    }
  }

  const file = await db.query.printFile.findFirst({
    where: and(eq(printFile.id, input.fileId), eq(printFile.userId, userId)),
  })
  if (!file || file.expiresAt <= new Date()) {
    return { ok: false, status: 410, error: "This file expired. Pick it again." }
  }
  if (!file.completedAt || !file.pages) {
    return { ok: false, status: 409, error: "The file hasn't finished uploading." }
  }
  const used = await db.query.printJob.findFirst({
    where: eq(printJob.fileId, file.id),
    columns: { id: true },
  })
  if (used) return { ok: false, status: 409, error: "You already sent this file. Pick it again to print more." }

  const priced = priceJob(desk.pricing, { ...input, filePages: file.pages, member })
  if (!priced.ok) return { ok: false, status: 422, error: priced.error }
  const q = priced.quote

  const [row] = await db
    .insert(printJob)
    .values({
      serviceId,
      userId,
      fileId: file.id,
      fileName: file.name,
      fileExpiresAt: file.expiresAt,
      filePages: file.pages,
      pageRange: input.pageRange,
      pages: q.pages,
      copies: q.copies,
      option: input.option,
      unitPrice: q.unitPrice,
      unitDiscount: q.unitDiscount,
      total: q.total,
      member,
      note: input.note,
    })
    .returning()
  return { ok: true, job: toClientJob(row) }
}
