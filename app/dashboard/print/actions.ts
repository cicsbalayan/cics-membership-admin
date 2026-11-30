"use server"

import { and, eq } from "drizzle-orm"
import { refresh, updateTag } from "next/cache"
import { z } from "zod"

import { db } from "@/lib/db"
import { printJob, type PrintJobStatus } from "@/lib/db/print-schema"
import { service } from "@/lib/db/schema"
import { NOTIFICATIONS_TAG, createNotification } from "@/lib/notifications"
import { expireOldFiles } from "@/lib/print-files"
import { PRINT_REPLY_MAX } from "@/lib/print-info"
import { effectiveStatus, priceJob } from "@/lib/print-jobs"
import { PAGE_RANGE_MAX, PRINT_MAX_COPIES } from "@/lib/print-pricing"
import { peso } from "@/lib/service-info"
import { requireAdmin } from "@/lib/session"

export type PrintActionState = { error?: string; ok?: boolean }

const uuid = z.uuid()

/** Where a job can go next from each stage. */
const nextStatuses: Record<PrintJobStatus, PrintJobStatus[]> = {
  sent: ["printing", "ready", "declined"],
  printing: ["ready", "declined"],
  ready: ["claimed", "declined"],
  claimed: [],
  declined: [],
  expired: [],
}

async function tidy() {
  if ((await expireOldFiles().catch(() => 0)) > 0) updateTag(NOTIFICATIONS_TAG)
}

async function loadJob(id: string) {
  if (!uuid.safeParse(id).success) return null
  return (await db.query.printJob.findFirst({ where: eq(printJob.id, id) })) ?? null
}

/**
 * Moves a job along. Ready and declined tell the student in the app; ready
 * includes the amount to pay at pickup.
 */
export async function setPrintStatus(
  id: string,
  status: PrintJobStatus,
  reply: string
): Promise<PrintActionState> {
  const session = await requireAdmin()
  await tidy()
  const job = await loadJob(id)
  if (!job) return { error: "Job not found." }
  const current = effectiveStatus(job)
  if (!nextStatuses[current].includes(status)) {
    return { error: current === "expired" ? "This job expired with its file." : "Someone already moved this job." }
  }
  const message = reply.trim()
  if (message.length > PRINT_REPLY_MAX) return { error: `Keep the message under ${PRINT_REPLY_MAX} characters.` }
  if (status === "declined" && message.length < 3) {
    return { error: "Add a short reason so the student knows why." }
  }

  const [row] = await db
    .update(printJob)
    .set({ status, reply: message || job.reply, handledBy: session.user.id })
    .where(and(eq(printJob.id, id), eq(printJob.status, job.status)))
    .returning()
  if (!row) return { error: "Someone already moved this job." }

  if (status === "ready" || status === "declined") {
    const body =
      status === "ready"
        ? `"${row.fileName}" is printed. Pick it up at the CICS Student Council office and pay ${peso(row.total)}.`
        : `The council declined "${row.fileName}".`
    try {
      await createNotification({
        title: status === "ready" ? "Print job ready for pickup" : "Print job declined",
        body: message ? `${body}\n\n${message}` : body,
        kind: "update",
        audience: "direct",
        sentBy: session.user.id,
        recipients: [row.userId],
      })
      updateTag(NOTIFICATIONS_TAG)
    } catch (e) {
      console.error("Couldn't send the print notification", e)
    }
  }
  refresh()
  return { ok: true }
}

const editInput = z.object({
  option: z.string().trim().min(1).max(60),
  copies: z.coerce.number().int().min(1).max(PRINT_MAX_COPIES),
  pageRange: z.string().trim().max(PAGE_RANGE_MAX),
})

/** Changes a job's option, copies or pages; the price is worked out again. */
export async function updatePrintJob(
  id: string,
  input: z.input<typeof editInput>
): Promise<PrintActionState> {
  await requireAdmin()
  const parsed = editInput.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the options." }
  const job = await loadJob(id)
  if (!job) return { error: "Job not found." }
  if (!["sent", "printing", "ready"].includes(effectiveStatus(job))) {
    return { error: "Finished jobs can't be changed." }
  }
  const desk = await db.query.service.findFirst({
    where: eq(service.id, job.serviceId),
    columns: { pricing: true },
  })
  const priced = priceJob(desk?.pricing ?? null, {
    ...parsed.data,
    filePages: job.filePages,
    member: job.member,
  })
  if (!priced.ok) return { error: priced.error }
  const q = priced.quote
  await db
    .update(printJob)
    .set({
      option: parsed.data.option,
      copies: q.copies,
      pageRange: parsed.data.pageRange,
      pages: q.pages,
      unitPrice: q.unitPrice,
      unitDiscount: q.unitDiscount,
      total: q.total,
    })
    .where(eq(printJob.id, id))
  refresh()
  return { ok: true }
}
