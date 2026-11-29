import { LETTERHEAD } from "@/lib/letters/letterhead"
import { MARGINS, PAPERS, parseRuns, type LetterBody } from "@/lib/letters/model"

/**
 * Google Docs batchUpdate requests that rebuild a letter in an empty
 * document: same paper, margins, Times New Roman 11 pt, justified body and
 * bold runs as the printed page. Signature blocks are stacked in Docs; the
 * letterhead is added separately (docs-header.ts).
 */
type Para = { markup: string; bold?: boolean; justify?: boolean; spaceAbove?: boolean }

function layout(body: LetterBody): Para[] {
  const blank: Para = { markup: "" }
  const out: Para[] = [{ markup: body.date }, blank]
  out.push({ markup: body.recipient.name, bold: true })
  body.recipient.lines.forEach((l) => out.push({ markup: l }))
  out.push(blank, { markup: body.salutation }, blank)
  body.paragraphs
    .filter((p) => p.trim())
    .forEach((p, i) => out.push({ markup: p, justify: true, spaceAbove: i > 0 }))
  body.signers.forEach((s, i) => {
    out.push(blank)
    if (i > 0) out.push(blank)
    out.push({ markup: s.label }, blank, blank, blank, { markup: s.name, bold: true })
    s.lines.forEach((l) => out.push({ markup: l }))
  })
  return out
}

const pt = (mm: number) => ({ magnitude: Math.round((mm / 25.4) * 72 * 100) / 100, unit: "PT" })

export function docsRequests(body: LetterBody) {
  const paper = PAPERS[body.paper]
  const paras = layout(body)
  let text = ""
  const bold: [number, number][] = []
  const justified: [number, number][] = []
  const spaced: [number, number][] = []
  for (const p of paras) {
    const start = text.length
    for (const run of parseRuns(p.markup)) {
      if (run.bold || p.bold) bold.push([text.length, text.length + run.text.length])
      text += run.text
    }
    if (p.justify) justified.push([start, text.length + 1])
    if (p.spaceAbove) spaced.push([start, text.length + 1])
    text += "\n"
  }
  // Docs indexes count UTF-16 code units from 1, like JavaScript strings.
  const range = ([a, b]: [number, number]) => ({ startIndex: a + 1, endIndex: b + 1 })
  const all: [number, number] = [0, text.length]
  return [
    { insertText: { location: { index: 1 }, text } },
    {
      updateDocumentStyle: {
        documentStyle: {
          pageSize: { width: pt(paper.width), height: pt(paper.height) },
          marginTop: pt(MARGINS.top),
          marginBottom: pt(MARGINS.bottom),
          marginHeader: pt(LETTERHEAD.top),
          marginFooter: pt(LETTERHEAD.footer.bottom),
          marginLeft: pt(MARGINS.left),
          marginRight: pt(MARGINS.right),
        },
        fields: "pageSize,marginTop,marginBottom,marginLeft,marginRight,marginHeader,marginFooter",
      },
    },
    {
      updateTextStyle: {
        range: range(all),
        textStyle: {
          weightedFontFamily: { fontFamily: "Times New Roman" },
          fontSize: { magnitude: 11, unit: "PT" },
          bold: false,
        },
        fields: "weightedFontFamily,fontSize,bold",
      },
    },
    {
      updateParagraphStyle: {
        range: range(all),
        paragraphStyle: {
          alignment: "START",
          lineSpacing: 100,
          spaceAbove: { magnitude: 0, unit: "PT" },
          spaceBelow: { magnitude: 0, unit: "PT" },
        },
        fields: "alignment,lineSpacing,spaceAbove,spaceBelow",
      },
    },
    ...justified.map((r) => ({
      updateParagraphStyle: { range: range(r), paragraphStyle: { alignment: "JUSTIFIED" }, fields: "alignment" },
    })),
    ...spaced.map((r) => ({
      updateParagraphStyle: {
        range: range(r),
        paragraphStyle: { spaceAbove: { magnitude: 11, unit: "PT" } },
        fields: "spaceAbove",
      },
    })),
    ...bold
      .filter(([a, b]) => b > a)
      .map((r) => ({ updateTextStyle: { range: range(r), textStyle: { bold: true }, fields: "bold" } })),
  ]
}
