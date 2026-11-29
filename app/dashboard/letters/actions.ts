"use server"

import { eq } from "drizzle-orm"
import { redirect } from "next/navigation"
import { z } from "zod"

import { currentAcademicYear } from "@/lib/academic-year"
import { db } from "@/lib/db"
import { letter } from "@/lib/db/schema"
import { draftLetter, structureLetter } from "@/lib/letters/ai"
import { getLetter, knownPeople } from "@/lib/letters/data"
import { docxLines } from "@/lib/letters/docx"
import { docUrl, downloadAsDocx, saveToGoogleDocs, searchDriveLetters, type DriveLetter } from "@/lib/letters/google"
import {
  BRIEF_MAX,
  LETTER_TITLE_MAX,
  clampBody,
  letterBodySchema,
  letterTitleSchema,
  type LetterBody,
} from "@/lib/letters/model"
import { isPresetId, presetBody, presets, withKnownNames } from "@/lib/letters/presets"
import { requireAdmin } from "@/lib/session"

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }

function failure(e: unknown): { ok: false; error: string } {
  console.error(e)
  return { ok: false, error: e instanceof Error ? e.message : "Something went wrong. Try again." }
}

const uuid = z.uuid()

/** Starts a letter from a preset, reusing names from earlier letters, and opens it. */
export async function createLetter(preset: string) {
  const session = await requireAdmin()
  if (!isPresetId(preset)) return
  const body = withKnownNames(presetBody(preset), await knownPeople())
  const [row] = await db
    .insert(letter)
    .values({
      title: presets[preset].title(currentAcademicYear()),
      preset,
      body,
      createdBy: session.user.id,
      updatedBy: session.user.id,
    })
    .returning({ id: letter.id })
  redirect(`/dashboard/letters/${row.id}`)
}

type Edit = { title: string; body: LetterBody }

function parseEdit(input: Edit) {
  const title = letterTitleSchema.safeParse(input.title)
  if (!title.success) return { error: title.error.issues[0].message }
  const body = letterBodySchema.safeParse(input.body)
  if (!body.success) return { error: body.error.issues[0].message }
  return { title: title.data, body: body.data }
}

/** Autosave from the editor. */
export async function saveLetter(id: string, input: Edit): Promise<Result> {
  const session = await requireAdmin()
  if (!uuid.safeParse(id).success) return { ok: false, error: "Letter not found." }
  const edit = parseEdit(input)
  if ("error" in edit) return { ok: false, error: edit.error! }
  const updated = await db
    .update(letter)
    .set({ ...edit, updatedBy: session.user.id })
    .where(eq(letter.id, id))
    .returning({ id: letter.id })
  return updated.length ? { ok: true } : { ok: false, error: "Letter not found. It may have been deleted." }
}

export async function deleteLetter(id: string) {
  await requireAdmin()
  if (uuid.safeParse(id).success) await db.delete(letter).where(eq(letter.id, id))
  redirect("/dashboard/letters")
}

export async function duplicateLetter(id: string) {
  const session = await requireAdmin()
  const source = await getLetter(id)
  if (!source) redirect("/dashboard/letters")
  const [row] = await db
    .insert(letter)
    .values({
      title: `Copy of ${source.title}`.slice(0, LETTER_TITLE_MAX),
      preset: source.preset,
      body: source.body,
      brief: source.brief,
      createdBy: session.user.id,
      updatedBy: session.user.id,
    })
    .returning({ id: letter.id })
  redirect(`/dashboard/letters/${row.id}`)
}

/** Gemini writes the recipient, salutation and body from the brief; signatures stay as they are. */
export async function draftWithGemini(
  id: string,
  input: { brief: string; body: LetterBody }
): Promise<Result<{ body: LetterBody; title: string }>> {
  const session = await requireAdmin()
  const row = await getLetter(id)
  if (!row) return { ok: false, error: "Letter not found." }
  const brief = input.brief.trim()
  if (!brief) return { ok: false, error: "Write a short brief first." }
  if (brief.length > BRIEF_MAX) return { ok: false, error: `Keep the brief under ${BRIEF_MAX} characters.` }
  const current = letterBodySchema.safeParse(input.body)
  if (!current.success) return { ok: false, error: current.error.issues[0].message }
  try {
    const preset = isPresetId(row.preset) ? row.preset : "drive"
    const draft = await draftLetter({ preset, brief, current: current.data })
    const body = clampBody({
      ...current.data,
      recipient: {
        name: draft.recipientName?.trim() || current.data.recipient.name,
        lines: draft.recipientLines?.length ? draft.recipientLines : current.data.recipient.lines,
      },
      salutation: draft.salutation?.trim() || current.data.salutation,
      paragraphs: (draft.paragraphs ?? []).map((p) => p.trim()).filter(Boolean),
    })
    await db.update(letter).set({ body, brief, updatedBy: session.user.id }).where(eq(letter.id, id))
    return { ok: true, body, title: (draft.title ?? "").trim().slice(0, LETTER_TITLE_MAX) }
  } catch (e) {
    return failure(e)
  }
}

export async function searchDrive(term: string): Promise<Result<{ files: DriveLetter[] }>> {
  await requireAdmin()
  try {
    return { ok: true, files: await searchDriveLetters(term) }
  } catch (e) {
    return failure(e)
  }
}

/** Reads a Word file or Google Doc from Drive and turns it into a new letter with Gemini. */
export async function importFromDrive(file: { id: string; kind: DriveLetter["kind"]; name: string }): Promise<Result> {
  const session = await requireAdmin()
  if (!/^[\w-]{10,200}$/.test(file.id) || !["gdoc", "docx"].includes(file.kind)) {
    return { ok: false, error: "Pick a file from the list." }
  }
  let id: string
  try {
    const { bytes, name } = await downloadAsDocx(file.id, file.kind)
    const fileName = name || file.name
    const lines = docxLines(bytes)
    if (!lines.some((l) => l.text.trim())) return { ok: false, error: "That file has no text to import." }
    const s = await structureLetter(fileName, lines)
    const body = clampBody({
      paper: "letter",
      signerLayout: "stack",
      date: s.date?.trim() || "",
      recipient: { name: (s.recipientName ?? "").replaceAll("**", ""), lines: s.recipientLines ?? [] },
      salutation: s.salutation ?? "",
      paragraphs: (s.paragraphs ?? []).filter((p) => p.trim()),
      signers: (s.signers ?? []).map((x) => ({ ...x, name: (x.name ?? "").replaceAll("**", "") })),
    })
    const [row] = await db
      .insert(letter)
      .values({
        title: (s.title?.trim() || fileName.replace(/\.docx$/i, "") || "Imported letter").slice(0, LETTER_TITLE_MAX),
        preset: "drive",
        body,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      })
      .returning({ id: letter.id })
    id = row.id
  } catch (e) {
    return failure(e)
  }
  redirect(`/dashboard/letters/${id}`)
}

/** Saves the editor's text, writes it into a formatted Google Doc (the same one each time) and returns its link. */
export async function saveToDocs(id: string, input: Edit): Promise<Result<{ url: string }>> {
  const session = await requireAdmin()
  const row = await getLetter(id)
  if (!row) return { ok: false, error: "Letter not found." }
  const edit = parseEdit(input)
  if ("error" in edit) return { ok: false, error: edit.error! }
  try {
    const docId = await saveToGoogleDocs(edit.title, edit.body, row.docId)
    await db.update(letter).set({ ...edit, docId, updatedBy: session.user.id }).where(eq(letter.id, id))
    return { ok: true, url: docUrl(docId) }
  } catch (e) {
    return failure(e)
  }
}
