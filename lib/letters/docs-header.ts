import { LETTERHEAD, type LetterheadLine } from "@/lib/letters/letterhead"
import { MARGINS, PAPERS, type Paper } from "@/lib/letters/model"

/**
 * Google Docs can't float an image behind text like the Word letterhead, so
 * the Doc header is a borderless 1×3 table: seal | centred lines | empty
 * (the empty column keeps the lines centred on the page). The contact line,
 * the 1 pt rule and the college line follow under the table.
 */
export type HeaderLayout = {
  segmentId: string
  /** The empty paragraph Docs keeps before a table. */
  lead: number
  tableStart: number
  /** Start index of the paragraph in each of the three cells. */
  cells: [number, number, number]
  /** Start of the paragraph after the table. */
  trailing: number
}

const pt = (mm: number) => ({ magnitude: Math.round((mm / 25.4) * 72 * 100) / 100, unit: "PT" })
const font = { weightedFontFamily: { fontFamily: "Times New Roman" } }
const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16)
  return { color: { rgbColor: { red: (n >> 16) / 255, green: ((n >> 8) & 255) / 255, blue: (n & 255) / 255 } } }
}
const black = { color: { rgbColor: { red: 0, green: 0, blue: 0 } } }

/** Text, styles and table look. Indices assume a fresh header from createHeader + insertTable. */
export function headerRequests(h: HeaderLayout, paper: Paper) {
  const seg = h.segmentId
  const range = (start: number, end: number) => ({ segmentId: seg, startIndex: start, endIndex: end })
  const paragraph = (start: number, end: number, style: object, fields: string) => ({
    updateParagraphStyle: { range: range(start, end), paragraphStyle: style, fields },
  })
  const text = (start: number, end: number, style: object, fields: string) => ({
    updateTextStyle: { range: range(start, end), textStyle: style, fields },
  })
  const single = { lineSpacing: 100, spaceAbove: { magnitude: 0, unit: "PT" }, spaceBelow: { magnitude: 0, unit: "PT" } }
  const singleFields = "lineSpacing,spaceAbove,spaceBelow"
  const out: object[] = []

  // 1. Under the table: contact line, rule, college line, then an empty 12 pt line.
  const contact = `${LETTERHEAD.contact.text}\n`
  const college = ` ${LETTERHEAD.college}\n`
  const t = h.trailing
  const ruleAt = t + contact.length
  const collegeAt = ruleAt + 1
  const after = `${contact}\n${college}`
  out.push(
    { insertText: { location: { segmentId: seg, index: t }, text: after } },
    text(t, t + after.length + 1, { ...font, fontSize: { magnitude: LETTERHEAD.size, unit: "PT" }, bold: false }, "weightedFontFamily,fontSize,bold"),
    text(t, t + contact.length - 1, { fontSize: { magnitude: LETTERHEAD.contact.size, unit: "PT" } }, "fontSize"),
    paragraph(t, t + after.length + 1, { ...single, alignment: "START" }, `${singleFields},alignment`),
    text(collegeAt, collegeAt + college.length - 1, { bold: true }, "bold"),
    paragraph(t, t + contact.length, { alignment: "CENTER" }, "alignment"),
    paragraph(ruleAt, ruleAt + 1, {
      borderBottom: { width: { magnitude: 1, unit: "PT" }, padding: { magnitude: 0, unit: "PT" }, dashStyle: "SOLID", color: black },
    }, "borderBottom"),
    text(t + after.length, t + after.length + 1, { fontSize: { magnitude: 12, unit: "PT" } }, "fontSize"),
  )

  // 2. Middle cell: the centred lines.
  const lines = LETTERHEAD.lines.map((l) => l.text).join("\n")
  const c = h.cells[1]
  out.push(
    { insertText: { location: { segmentId: seg, index: c }, text: lines } },
    text(c, c + lines.length, { ...font, fontSize: { magnitude: LETTERHEAD.size, unit: "PT" }, bold: false }, "weightedFontFamily,fontSize,bold"),
    paragraph(c, c + lines.length + 1, { ...single, alignment: "CENTER" }, `${singleFields},alignment`),
  )
  let at = c
  for (const line of LETTERHEAD.lines as readonly LetterheadLine[]) {
    const end = at + line.text.length
    const style: Record<string, unknown> = {}
    if (line.bold) style.bold = true
    if (line.size) style.fontSize = { magnitude: line.size, unit: "PT" }
    if (line.color) style.foregroundColor = hex(line.color)
    const fields = Object.keys(style).join(",")
    if (fields) out.push(text(at, end, style, fields))
    at = end + 1
  }

  // 3. The empty paragraph before the table: as small as Docs allows.
  out.push(text(h.lead, h.lead + 1, { fontSize: { magnitude: 1, unit: "PT" } }, "fontSize"))
  out.push(paragraph(h.lead, h.lead + 1, single, singleFields))

  // 4. Table: no borders or padding, side columns as wide as the seal.
  const content = PAPERS[paper].width - MARGINS.left - MARGINS.right
  const side = LETTERHEAD.seal.width
  const none = { width: { magnitude: 0, unit: "PT" }, dashStyle: "SOLID", color: { color: { rgbColor: { red: 1, green: 1, blue: 1 } } } }
  const zero = { magnitude: 0, unit: "PT" }
  const tableStartLocation = { segmentId: seg, index: h.tableStart }
  out.push(
    {
      updateTableCellStyle: {
        tableRange: { tableCellLocation: { tableStartLocation, rowIndex: 0, columnIndex: 0 }, rowSpan: 1, columnSpan: 3 },
        tableCellStyle: {
          borderLeft: none, borderRight: none, borderTop: none, borderBottom: none,
          paddingLeft: zero, paddingRight: zero, paddingTop: zero, paddingBottom: zero,
          contentAlignment: "MIDDLE",
        },
        fields: "borderLeft,borderRight,borderTop,borderBottom,paddingLeft,paddingRight,paddingTop,paddingBottom,contentAlignment",
      },
    },
    ...[side, content - 2 * side, side].map((w, i) => ({
      updateTableColumnProperties: {
        tableStartLocation,
        columnIndices: [i],
        tableColumnProperties: { widthType: "FIXED_WIDTH", width: pt(w) },
        fields: "widthType,width",
      },
    })),
  )
  return out
}

/** The seal, in its own request: Google fetches it by URL, and that can fail. */
export function sealRequest(h: HeaderLayout, sealUrl: string) {
  const { width, height } = LETTERHEAD.seal
  return {
    insertInlineImage: {
      location: { segmentId: h.segmentId, index: h.cells[0] },
      uri: sealUrl,
      objectSize: { width: pt(width * 0.96), height: pt(height * 0.96) },
    },
  }
}

/** The red BatStateU tagline as the Doc's footer (a fresh footer starts at index 0). */
export function footerRequests(footerId: string) {
  const { footer } = LETTERHEAD
  const range = (end: number) => ({ segmentId: footerId, startIndex: 0, endIndex: end })
  return [
    { insertText: { location: { segmentId: footerId, index: 0 }, text: footer.text } },
    {
      updateTextStyle: {
        range: range(footer.text.length),
        textStyle: {
          weightedFontFamily: { fontFamily: footer.font },
          fontSize: { magnitude: footer.size, unit: "PT" },
          bold: true,
          italic: true,
          foregroundColor: hex(footer.color),
        },
        fields: "weightedFontFamily,fontSize,bold,italic,foregroundColor",
      },
    },
    {
      updateParagraphStyle: {
        range: range(footer.text.length + 1),
        paragraphStyle: { alignment: "CENTER", spaceAbove: { magnitude: 0, unit: "PT" }, spaceBelow: { magnitude: 0, unit: "PT" } },
        fields: "alignment,spaceAbove,spaceBelow",
      },
    },
  ]
}
