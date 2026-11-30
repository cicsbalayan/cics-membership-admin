import "server-only"

import { and, asc, count, eq, gt, lt } from "drizzle-orm"
import { PDFDocument } from "pdf-lib"
import { z } from "zod"

import { db } from "@/lib/db"
import { printFile, printFileChunk, printJob } from "@/lib/db/print-schema"
import { createNotification } from "@/lib/notifications"
import {
  PRINT_CHUNK_BYTES,
  PRINT_FILE_TTL_MS,
  PRINT_MAX_BYTES,
  PRINT_TYPES,
  type PrintMime,
} from "@/lib/print-info"

type Result<T> = { ok: true; value: T } | { ok: false; status: number; error: string }
const fail = (status: number, error: string) => ({ ok: false as const, status, error })

/** Uploads a student may have going at once, sent or not. */
const OPEN_UPLOADS_MAX = 5

export const uploadInput = z.object({
  name: z.string().trim().min(1, "The file needs a name.").max(200),
  mime: z.enum(Object.keys(PRINT_TYPES) as [PrintMime, ...PrintMime[]], {
    error: "Send a PDF, JPG or PNG. Save Word files as PDF first.",
  }),
  size: z
    .number()
    .int()
    .min(1, "That file is empty.")
    .max(PRINT_MAX_BYTES, `Keep files under ${PRINT_MAX_BYTES / (1024 * 1024)} MB.`),
})

/** Starts an upload. The app then sends `chunks` pieces of `chunkSize` bytes. */
export async function startUpload(userId: string, input: z.infer<typeof uploadInput>) {
  const [{ open }] = await db
    .select({ open: count() })
    .from(printFile)
    .where(and(eq(printFile.userId, userId), gt(printFile.expiresAt, new Date())))
  if (open >= OPEN_UPLOADS_MAX) {
    return fail(429, "You've uploaded a lot of files in the last hour. Wait a bit and try again.")
  }
  const chunks = Math.ceil(input.size / PRINT_CHUNK_BYTES)
  const [row] = await db
    .insert(printFile)
    .values({ ...input, userId, chunks, expiresAt: new Date(Date.now() + PRINT_FILE_TTL_MS) })
    .returning({ id: printFile.id, expiresAt: printFile.expiresAt })
  return {
    ok: true as const,
    value: { id: row.id, chunkSize: PRINT_CHUNK_BYTES, chunks, expiresAt: row.expiresAt.toISOString() },
  }
}

async function liveFileOf(userId: string, fileId: string) {
  if (!z.uuid().safeParse(fileId).success) return null
  const file = await db.query.printFile.findFirst({
    where: and(eq(printFile.id, fileId), eq(printFile.userId, userId)),
  })
  return file && file.expiresAt > new Date() ? file : null
}

/** Stores piece `idx` of an upload. Sending the same piece again replaces it. */
export async function putChunk(
  userId: string,
  fileId: string,
  idx: number,
  data: Uint8Array
): Promise<Result<null>> {
  const file = await liveFileOf(userId, fileId)
  if (!file) return fail(404, "This upload expired. Pick the file again.")
  if (file.completedAt) return fail(409, "This file is already uploaded.")
  if (!Number.isInteger(idx) || idx < 0 || idx >= file.chunks) return fail(400, "Unknown file piece.")
  const expected = idx < file.chunks - 1 ? PRINT_CHUNK_BYTES : file.size - PRINT_CHUNK_BYTES * (file.chunks - 1)
  if (data.byteLength !== expected) return fail(400, "A piece of the file arrived damaged. Try again.")
  const buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  await db
    .insert(printFileChunk)
    .values({ fileId, idx, data: buffer })
    .onConflictDoUpdate({ target: [printFileChunk.fileId, printFileChunk.idx], set: { data: buffer } })
  return { ok: true, value: null }
}

async function pdfPages(bytes: Uint8Array) {
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })
    return doc.getPageCount()
  } catch {
    return null
  }
}

/** Checks every piece arrived, then counts the pages. */
export async function finishUpload(userId: string, fileId: string) {
  const file = await liveFileOf(userId, fileId)
  if (!file) return fail(404, "This upload expired. Pick the file again.")
  const done = (pages: number) => ({
    ok: true as const,
    value: { id: file.id, name: file.name, size: file.size, pages, expiresAt: file.expiresAt.toISOString() },
  })
  if (file.completedAt && file.pages) return done(file.pages)

  const rows = await db
    .select({ data: printFileChunk.data })
    .from(printFileChunk)
    .where(eq(printFileChunk.fileId, fileId))
    .orderBy(asc(printFileChunk.idx))
  if (rows.length !== file.chunks) return fail(409, "Part of the file is missing. Try again.")
  const bytes = Buffer.concat(rows.map((r) => r.data))
  if (bytes.byteLength !== file.size) return fail(409, "The file arrived damaged. Try again.")

  const pages = file.mime === "application/pdf" ? await pdfPages(bytes) : 1
  if (!pages) {
    await db.delete(printFile).where(eq(printFile.id, fileId))
    return fail(422, "Couldn't read this PDF. Open it, save or export it as PDF again, and retry.")
  }
  await db.update(printFile).set({ pages, completedAt: new Date() }).where(eq(printFile.id, fileId))
  return done(pages)
}

/** For the console's download button: one piece of a file that hasn't expired. */
export async function readChunk(fileId: string, idx: number) {
  if (!z.uuid().safeParse(fileId).success || !Number.isInteger(idx) || idx < 0) return null
  const file = await db.query.printFile.findFirst({
    where: and(eq(printFile.id, fileId), gt(printFile.expiresAt, new Date())),
    columns: { name: true, mime: true, chunks: true, size: true },
  })
  if (!file || idx >= file.chunks) return null
  const row = await db.query.printFileChunk.findFirst({
    where: and(eq(printFileChunk.fileId, fileId), eq(printFileChunk.idx, idx)),
  })
  return row ? { ...file, data: row.data } : null
}

/**
 * Deletes files older than an hour and marks jobs nobody started as
 * expired, telling each student. Returns how many students were told, so
 * the caller can refresh the notification stamp (revalidateTag in route
 * handlers, updateTag in Server Actions).
 */
export async function expireOldFiles() {
  const now = new Date()
  const expired = await db
    .update(printJob)
    .set({ status: "expired", fileId: null })
    .where(and(eq(printJob.status, "sent"), lt(printJob.fileExpiresAt, now)))
    .returning({ userId: printJob.userId, fileName: printJob.fileName })
  // Abandoned uploads go too. Jobs past "sent" keep their record; the
  // foreign key clears their file_id.
  await db.delete(printFile).where(lt(printFile.expiresAt, now))

  for (const job of expired) {
    await createNotification({
      title: "Print job expired",
      body: `The council couldn't get to "${job.fileName}" within an hour, so the file was deleted. Send it again from the print desk.`,
      kind: "update",
      audience: "direct",
      sentBy: null,
      recipients: [job.userId],
    }).catch((e) => console.error("Couldn't send the expiry notification", e))
  }
  return expired.length
}
