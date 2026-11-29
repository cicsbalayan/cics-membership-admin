import "server-only"

import {
  GeminiError,
  RETRYABLE,
  fallbackModels,
  generateJson,
  listModels,
  type GeminiCreds,
  type GeminiSchema,
} from "@/lib/integrations/gemini"
import { geminiCreds, setGeminiModel } from "@/lib/integrations/store"
import type { DocxLine } from "@/lib/letters/docx"
import { letterDate, type LetterBody, type LetterSigner } from "@/lib/letters/model"
import { presets, type PresetId } from "@/lib/letters/presets"

const ORG = `the College of Informatics and Computing Sciences Student Council (CICS SC) of Batangas State University The National Engineering University (BatStateU The NEU) – Balayan Campus, Philippines`

/** The membership fee letter the council already sent: the house style. */
const EXAMPLE = `Sir:

Greetings of peace and prosperity!

We respectfully request approval to collect membership fees from the students of the **College of Informatics and Computing Sciences** for the **2026-2027 Academic Year**.

The proposed membership fee is **₱50.00** per member. The collected fees will be used to support the organization's activities, programs, and other legitimate organizational needs in accordance with the policies and guidelines of the institution.

We respectfully request your approval to proceed with the collection of the stated membership fee. We assure you that all funds collected will be properly recorded, accounted for, and used only for authorized organizational purposes.

Thank you for your time and consideration. We look forward to your favorable response.`

const STYLE = `House style:
- Formal Philippine university correspondence in English, written as "we" for the council.
- Open the body with "Greetings of peace and prosperity!" as its own paragraph and close with a short thank-you paragraph.
- Three to five short paragraphs. Be specific and respectful ("We respectfully request…").
- Bold with **double asterisks** only the few details an approver must not miss (what is requested, amounts, dates and times, venue, academic year): at most four bold phrases in the whole letter. Never bold whole sentences.
- Money as ₱50.00. Dates as "December 05, 2026". Times as "1:00 PM".
- Never invent names, amounts, dates, times or venues that the brief doesn't give. Write a bracketed placeholder such as [date] or [venue] instead.`

/** Models that were busy or slow lately, skipped for a while on this server. */
const cooldown = new Map<string, number>()
const COOLDOWN_MS = 10 * 60_000

/**
 * Runs `fn` on the council's model. When Google says it is busy, retired or
 * too slow, tries the newest other Flash, then Flash-Lite. A retired model is
 * replaced for good; a busy one is skipped for ten minutes.
 */
async function withGemini<T>(fn: (creds: GeminiCreds) => Promise<T>): Promise<T> {
  const creds = await geminiCreds()
  if (!creds) throw new GeminiError("Set up Gemini on the Integrations page first.", 412)
  let last: GeminiError | null = null
  const attempt = async (model: string): Promise<{ out: T } | null> => {
    try {
      return { out: await fn({ ...creds, model }) }
    } catch (e) {
      if (!(e instanceof GeminiError) || !RETRYABLE.includes(e.status)) throw e
      last = e
      cooldown.set(model, Date.now() + COOLDOWN_MS)
      return null
    }
  }
  if ((cooldown.get(creds.model) ?? 0) < Date.now()) {
    const first = await attempt(creds.model)
    if (first) return first.out
  }
  const retired = (last as GeminiError | null)?.status === 404
  for (const model of fallbackModels(await listModels(creds.apiKey), creds.model)) {
    const next = await attempt(model)
    if (!next) continue
    if (retired) await setGeminiModel(model)
    return next.out
  }
  console.error(last)
  throw new GeminiError("Gemini is busy right now (Google reports high demand). Try again in a minute.", 503)
}

const str: GeminiSchema = { type: "STRING" }
const strings: GeminiSchema = { type: "ARRAY", items: str }

export type Draft = {
  title: string
  recipientName: string
  recipientLines: string[]
  salutation: string
  paragraphs: string[]
}

/** Writes the recipient, salutation and body from an officer's brief. */
export async function draftLetter(input: { preset: PresetId | "drive"; brief: string; current: LetterBody }) {
  const preset = presets[input.preset === "drive" ? "blank" : input.preset]
  const c = input.current
  const signers = c.signers.map((s) => `${s.label} ${s.name || "[name]"}, ${s.lines.join(", ")}`).join("\n")
  return withGemini((creds) =>
    generateJson<Draft>(creds, {
      system: `You write official letters for ${ORG}. ${STYLE}\n\nExample of a letter the council sent:\n${EXAMPLE}`,
      prompt: `Kind of letter: ${preset.label}. ${preset.guide}

Today is ${letterDate()}.
Current recipient: ${c.recipient.name || "[not set]"}, ${c.recipient.lines.join(", ")}
Current salutation: ${c.salutation}
Signed by:
${signers}

The officer's brief:
${input.brief}

Write the letter. Keep the current recipient unless the brief names someone else; put their name in capitals with an honorific (e.g. MR. JUAN A. DELA CRUZ) and their position and office as recipientLines. The title is a short, readable name for the council's records in Title Case, under 70 characters, e.g. "Request for AVR and Projectors – TechQuest Finals".`,
      schema: {
        type: "OBJECT",
        properties: {
          title: str,
          recipientName: str,
          recipientLines: strings,
          salutation: str,
          paragraphs: { ...strings, description: "Body paragraphs in order, using **bold** for key details." },
        },
        required: ["title", "recipientName", "recipientLines", "salutation", "paragraphs"],
      },
    })
  )
}

type Imported = {
  title: string
  date: string
  recipientName: string
  recipientLines: string[]
  salutation: string
  paragraphs: string[]
  signers: LetterSigner[]
}

/** Sorts the lines of an existing Word or Google Docs letter into the letter format, word for word. */
export async function structureLetter(fileName: string, lines: DocxLine[]): Promise<Imported> {
  const text = lines.map((l, i) => `${i + 1}. [${l.align}] ${l.text}`).join("\n")
  return withGemini((creds) =>
    generateJson<Imported>(creds, {
      system: `You turn existing letters of ${ORG} into structured data. Copy the wording exactly, including **bold** markers; never rewrite, translate or summarise. Leave out letterheads, logos, page numbers and blank lines.`,
      prompt: `File name: ${fileName}

Numbered lines (alignment in brackets):
${text.slice(0, 30_000)}

Split it into: date; recipient name and the lines under it (position, office); salutation; body paragraphs (join wrapped lines of one paragraph with a space); and signature blocks. Each signature block has a label (the line above the signature, such as "Respectfully yours," or "Recommending Approval:" or "Noted by:"), the signer's name without ** markers, and the lines under the name. A block without its own label gets an empty label. The title is a short name for the letter.`,
      schema: {
        type: "OBJECT",
        properties: {
          title: str,
          date: str,
          recipientName: str,
          recipientLines: strings,
          salutation: str,
          paragraphs: strings,
          signers: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { label: str, name: str, lines: strings },
              required: ["label", "name", "lines"],
            },
          },
        },
        required: ["title", "date", "recipientName", "recipientLines", "salutation", "paragraphs", "signers"],
      },
    })
  )
}
