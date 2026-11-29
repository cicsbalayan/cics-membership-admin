import { z } from "zod"

/**
 * A council letter, laid out like the CICS SC "Request for Approval"
 * letters: date, recipient block, salutation, body, then signature blocks.
 * Every text line may mark bold runs as **like this**; nothing else is
 * stored as markup, so letters never hold raw HTML.
 */
export type LetterSigner = {
  /** Line above the signature space, e.g. "**Respectfully yours,**" or "Approved:". */
  label: string
  /** Printed in bold under the signature space. */
  name: string
  /** Position and office, one per line. */
  lines: string[]
}

export const PAPERS = {
  letter: { label: "Letter (8.5 × 11 in)", width: 215.9, height: 279.4 },
  a4: { label: "A4 (210 × 297 mm)", width: 210, height: 297 },
  folio: { label: "Folio / Long (8.5 × 13 in)", width: 215.9, height: 330.2 },
  legal: { label: "Legal (8.5 × 14 in)", width: 215.9, height: 355.6 },
} as const

export type Paper = keyof typeof PAPERS

/**
 * Page margins in mm: 1 in on every side, as in the CICS deployment report,
 * so the letterhead and the letter sit centred on the page.
 */
export const MARGINS = { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 } as const

export type LetterBody = {
  paper: Paper
  /** "stack" puts signature blocks under each other; "grid" pairs them up. */
  signerLayout: "stack" | "grid"
  date: string
  /** Who the letter is for: name in bold, then position and office. */
  recipient: { name: string; lines: string[] }
  salutation: string
  paragraphs: string[]
  signers: LetterSigner[]
}

export const LETTER_TITLE_MAX = 120
export const LINE_MAX = 300
export const PARAGRAPH_MAX = 3000
export const PARAGRAPHS_MAX = 20
export const SIGNERS_MAX = 6
export const BRIEF_MAX = 2000

const line = z.string().max(LINE_MAX, `Keep each line under ${LINE_MAX} characters.`)

export const letterBodySchema = z.object({
  paper: z.enum(Object.keys(PAPERS) as [Paper, ...Paper[]]),
  signerLayout: z.enum(["stack", "grid"]),
  date: line,
  recipient: z.object({ name: line, lines: z.array(line).max(4) }),
  salutation: line,
  paragraphs: z
    .array(z.string().max(PARAGRAPH_MAX, `Keep each paragraph under ${PARAGRAPH_MAX} characters.`))
    .max(PARAGRAPHS_MAX, `A letter can have up to ${PARAGRAPHS_MAX} paragraphs.`),
  signers: z
    .array(z.object({ label: line, name: line, lines: z.array(line).max(4) }))
    .max(SIGNERS_MAX),
})

export const letterTitleSchema = z
  .string()
  .trim()
  .min(1, "Give the letter a title.")
  .max(LETTER_TITLE_MAX)

/* ------------------------------------------------------------------ */
/* **bold** markup                                                     */
/* ------------------------------------------------------------------ */

export type Run = { text: string; bold: boolean }

/** "a **b** c" -> runs. An unclosed ** is kept as plain text. */
export function parseRuns(markup: string): Run[] {
  const runs: Run[] = []
  const parts = markup.split("**")
  const closed = parts.length % 2 === 1
  parts.forEach((text, i) => {
    const last = i === parts.length - 1
    const bold = i % 2 === 1 && (closed || !last)
    const value = !closed && last && i % 2 === 1 ? `**${text}` : text
    if (value) runs.push({ text: value, bold })
  })
  return merge(runs)
}

/** Runs -> markup, merging neighbours with the same weight. */
export function toMarkup(runs: Run[]) {
  return merge(runs)
    .map((r) => {
      if (!r.bold) return r.text
      // Keep spaces outside the markers so "** bold**" never happens.
      const lead = r.text.match(/^\s*/)![0]
      const trail = r.text.slice(lead.length).match(/\s*$/)![0]
      const core = r.text.slice(lead.length, r.text.length - trail.length)
      return core ? `${lead}**${core}**${trail}` : r.text
    })
    .join("")
}

export function plainText(markup: string) {
  return parseRuns(markup)
    .map((r) => r.text)
    .join("")
}

function merge(runs: Run[]) {
  const out: Run[] = []
  for (const r of runs) {
    if (!r.text) continue
    const prev = out[out.length - 1]
    if (prev && prev.bold === r.bold) prev.text += r.text
    else out.push({ ...r })
  }
  return out
}

/** "November 30, 2026" in Manila time, the way the council dates letters. */
export function letterDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "2-digit",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(now)
}

/** Cuts any letter (Gemini's included) down to the limits, so saving never fails on length. */
export function clampBody(body: LetterBody): LetterBody {
  const cut = (s: unknown, max = LINE_MAX) => (typeof s === "string" ? s : "").slice(0, max)
  const lines = (a: unknown, max: number) => (Array.isArray(a) ? a : []).slice(0, max).map((l) => cut(l))
  return {
    paper: body.paper in PAPERS ? body.paper : "letter",
    signerLayout: body.signerLayout === "grid" ? "grid" : "stack",
    date: cut(body.date),
    recipient: { name: cut(body.recipient?.name), lines: lines(body.recipient?.lines, 4) },
    salutation: cut(body.salutation),
    paragraphs: (Array.isArray(body.paragraphs) ? body.paragraphs : [])
      .slice(0, PARAGRAPHS_MAX)
      .map((p) => cut(p, PARAGRAPH_MAX)),
    signers: (Array.isArray(body.signers) ? body.signers : []).slice(0, SIGNERS_MAX).map((s) => ({
      label: cut(s?.label),
      name: cut(s?.name),
      lines: lines(s?.lines, 4),
    })),
  }
}
