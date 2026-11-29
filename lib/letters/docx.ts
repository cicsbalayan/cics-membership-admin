import "server-only"

import { inflateRawSync } from "node:zlib"

import { toMarkup, type Run } from "@/lib/letters/model"

/**
 * Reads the paragraphs of a Word file (.docx) as **bold** markup, enough
 * for Gemini to rebuild the letter. No dependencies: a .docx is a zip, and
 * the text lives in word/document.xml.
 */
export type DocxLine = { text: string; align: "left" | "center" | "right" | "justify" }

const MAX_XML = 20 * 1024 * 1024

function zipEntry(buf: Buffer, name: string): Buffer | null {
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return null
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break
    const method = buf.readUInt16LE(p + 10)
    const size = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    if (buf.toString("utf8", p + 46, p + 46 + nameLen) === name) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
      const data = buf.subarray(start, start + size)
      if (method === 0) return data
      if (method === 8) return inflateRawSync(data, { maxOutputLength: MAX_XML })
      return null
    }
    p += 46 + nameLen + extraLen + commentLen
  }
  return null
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }

function decode(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return entities[e] ?? m
  })
}

function isBold(run: string) {
  const props = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)?.[1] ?? ""
  const b = /<w:b(?:\s+w:val="([^"]*)")?\s*\/>/.exec(props)
  return !!b && !["0", "false", "off"].includes(b[1] ?? "")
}

const ALIGN: Record<string, DocxLine["align"]> = { both: "justify", center: "center", right: "right", end: "right" }

/** Throws when the file isn't a readable Word document. */
export function docxLines(file: Buffer): DocxLine[] {
  const xml = zipEntry(file, "word/document.xml")?.toString("utf8")
  if (!xml) throw new Error("That file isn't a Word document the console can read.")
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? xml
  const lines: DocxLine[] = []
  for (const [para] of body.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)) {
    const pPr = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(para)?.[1] ?? ""
    const align = ALIGN[/<w:jc w:val="(\w+)"/.exec(pPr)?.[1] ?? ""] ?? "left"
    const runs: Run[] = []
    for (const [run] of para.matchAll(/<w:r[\s>][\s\S]*?<\/w:r>/g)) {
      let text = ""
      for (const [piece, t] of run.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)) {
        text += t !== undefined ? decode(t) : piece.startsWith("<w:tab") ? "\t" : " "
      }
      if (text) runs.push({ text, bold: isBold(run) })
    }
    lines.push({ text: toMarkup(runs).replace(/\s+$/u, ""), align })
  }
  // Drop trailing blank lines; keep inner ones, they show the layout.
  while (lines.length && !lines[lines.length - 1].text.trim()) lines.pop()
  return lines
}
