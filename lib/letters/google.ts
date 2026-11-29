import "server-only"

import { ComposioError, execute, type ComposioCreds } from "@/lib/integrations/composio"
import { composioCreds } from "@/lib/integrations/store"
import { footerRequests, headerRequests, sealRequest, type HeaderLayout } from "@/lib/letters/docs-header"
import { docsRequests } from "@/lib/letters/docs-export"
import { LETTERHEAD } from "@/lib/letters/letterhead"
import type { LetterBody, Paper } from "@/lib/letters/model"

/** Google Drive and Docs through Composio, for importing and saving letters. */
const GDOC = "application/vnd.google-apps.document"
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
const MAX_FILE = 15 * 1024 * 1024

export type DriveLetter = { id: string; name: string; kind: "gdoc" | "docx"; modifiedTime: string; owner: string; url: string }

type Json = Record<string, unknown>

/** First value stored under `key` anywhere in a tool's output (wrappers vary by tool version). */
function find(value: unknown, key: string, depth = 0): unknown {
  if (!value || typeof value !== "object" || depth > 6) return undefined
  const obj = value as Json
  if (key in obj && obj[key] !== undefined && obj[key] !== null) return obj[key]
  for (const v of Object.values(obj)) {
    const hit = find(v, key, depth + 1)
    if (hit !== undefined) return hit
  }
  return undefined
}

export async function requireComposio(): Promise<ComposioCreds> {
  const creds = await composioCreds()
  if (!creds) throw new ComposioError("Sign in with Composio on the Integrations page first.")
  return creds
}

type DriveFile = Json & { id?: unknown }

async function findFiles(creds: ComposioCreds, match: string) {
  const data = await execute(creds, "GOOGLEDRIVE_FIND_FILE", {
    q: `trashed = false and (mimeType = '${GDOC}' or mimeType = '${DOCX}') and ${match}`,
    fields: "files(id,name,mimeType,modifiedTime,owners(displayName),webViewLink)",
    pageSize: 25,
    orderBy: "modifiedTime desc",
    corpora: "allDrives",
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  })
  return (find(data, "files") as DriveFile[] | undefined) ?? []
}

/** Word files and Google Docs named like the search, then ones containing it as a phrase. */
export async function searchDriveLetters(term: string): Promise<DriveLetter[]> {
  const creds = await requireComposio()
  const t = (term.trim() || "letter").slice(0, 80).replaceAll("\\", "\\\\").replaceAll("'", "\\'").replaceAll('"', "")
  const [named, mentioned] = await Promise.all([
    findFiles(creds, `name contains '${t}'`),
    findFiles(creds, `fullText contains '"${t}"'`),
  ])
  const seen = new Set<string>()
  return [...named, ...mentioned].flatMap((f) => {
    if (typeof f.id !== "string" || seen.has(f.id)) return []
    seen.add(f.id)
    const owner = (f.owners as Json[] | undefined)?.[0]?.displayName
    return [
      {
        id: f.id,
        name: String(f.name ?? "Untitled"),
        kind: f.mimeType === GDOC ? ("gdoc" as const) : ("docx" as const),
        modifiedTime: String(f.modifiedTime ?? ""),
        owner: typeof owner === "string" ? owner : "",
        url: String(f.webViewLink ?? ""),
      },
    ]
  })
}

/** The file as .docx bytes; Google Docs are exported to Word first. */
export async function downloadAsDocx(fileId: string, kind: DriveLetter["kind"]) {
  const creds = await requireComposio()
  const data = await execute(creds, "GOOGLEDRIVE_DOWNLOAD_FILE", {
    fileId,
    ...(kind === "gdoc" ? { mime_type: DOCX } : {}),
  })
  const url = find(data, "s3url")
  const name = find(data, "name")
  if (typeof url !== "string" || !url.startsWith("https://")) throw new ComposioError("Drive didn't return the file.")
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000), cache: "no-store" })
  if (!res.ok) throw new ComposioError(`Couldn't download the file (${res.status}).`)
  if (Number(res.headers.get("content-length") ?? 0) > MAX_FILE) throw new ComposioError("That file is larger than 15 MB.")
  const bytes = Buffer.from(await res.arrayBuffer())
  if (bytes.length > MAX_FILE) throw new ComposioError("That file is larger than 15 MB.")
  return { bytes, name: typeof name === "string" ? name : "" }
}

type Exec = (slug: string, args: Json) => Promise<Json>

/** The end of a Doc's body and whether it has the letterhead and tagline, or null when the Doc is gone. */
async function inspectDoc(exec: Exec, docId: string) {
  try {
    const data = await exec("GOOGLEDOCS_GET_DOCUMENT_BY_ID", { id: docId })
    const content = find(find(data, "body"), "content") as Json[] | undefined
    const end = content?.[content.length - 1]?.endIndex
    if (typeof end !== "number") return null
    return {
      end,
      hasHeader: typeof find(data, "defaultHeaderId") === "string",
      hasFooter: typeof find(data, "defaultFooterId") === "string",
    }
  } catch {
    return null
  }
}

/** Public URL of the seal, which Google fetches itself; null when the console isn't on a public URL. */
function sealUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const auth = process.env.BETTER_AUTH_URL
  const base = host ? `https://${host}` : auth?.startsWith("https://") ? auth : null
  return base ? new URL(LETTERHEAD.seal.src, base).toString() : null
}

/** Adds the red BatStateU tagline as the Doc's footer. */
export async function addTagline(exec: Exec, docId: string) {
  const update = (edit_docs: object[]) => exec("GOOGLEDOCS_UPDATE_EXISTING_DOCUMENT", { document_id: docId, edit_docs })
  const footerId = find(find(await update([{ createFooter: { type: "DEFAULT" } }]), "createFooter"), "footerId")
  if (typeof footerId !== "string") throw new ComposioError("Google Docs didn't create the footer.")
  await update(footerRequests(footerId))
}

/** Adds the BatStateU letterhead as the Doc's header (see docs-header.ts). */
export async function addLetterhead(exec: Exec, docId: string, paper: Paper, seal: string | null) {
  const update = (edit_docs: object[]) => exec("GOOGLEDOCS_UPDATE_EXISTING_DOCUMENT", { document_id: docId, edit_docs })
  const headerId = find(find(await update([{ createHeader: { type: "DEFAULT" } }]), "createHeader"), "headerId")
  if (typeof headerId !== "string") throw new ComposioError("Google Docs didn't create the letterhead.")
  await update([{ insertTable: { rows: 1, columns: 3, endOfSegmentLocation: { segmentId: headerId } } }])
  const headers = find(await exec("GOOGLEDOCS_GET_DOCUMENT_BY_ID", { id: docId }), "headers") as Json | undefined
  const content = ((headers?.[headerId] as Json | undefined)?.content as Json[] | undefined) ?? []
  const table = content.find((c) => c.table) as { startIndex: number; table: { tableRows: { tableCells: { content: { startIndex: number }[] }[] }[] } } | undefined
  const cells = table?.table.tableRows[0]?.tableCells.map((c) => c.content[0]?.startIndex)
  const trailing = content[content.length - 1]?.startIndex
  if (!table || cells?.length !== 3 || cells.some((c) => typeof c !== "number") || typeof trailing !== "number") {
    throw new ComposioError("Google Docs made an unexpected letterhead layout.")
  }
  const layout: HeaderLayout = {
    segmentId: headerId,
    lead: Number(content[0]?.startIndex ?? 0),
    tableStart: table.startIndex,
    cells: cells as [number, number, number],
    trailing,
  }
  await update(headerRequests(layout, paper))
  if (!seal) return
  try {
    await update([sealRequest(layout, seal)])
  } catch (e) {
    // The letterhead still works without the seal; Google may fail to fetch it.
    console.error("Letterhead seal not added", e)
  }
}

/**
 * Writes the letter into its Google Doc, replacing what was there, or into
 * a new Doc. Returns the Doc id.
 */
export async function saveToGoogleDocs(title: string, body: LetterBody, docId: string | null) {
  const creds = await requireComposio()
  const exec: Exec = (slug, args) => execute(creds, slug, args)
  const doc = docId ? await inspectDoc(exec, docId) : null
  let id = doc ? docId : null
  if (!id) {
    const made = await exec("GOOGLEDOCS_CREATE_DOCUMENT", { title })
    const found = find(made, "documentId") ?? find(made, "document_id") ?? find(made, "id")
    if (typeof found !== "string") throw new ComposioError("Google Docs didn't return the new document.")
    id = found
  }
  const clear = doc && doc.end > 2 ? [{ deleteContentRange: { range: { startIndex: 1, endIndex: doc.end - 1 } } }] : []
  await exec("GOOGLEDOCS_UPDATE_EXISTING_DOCUMENT", { document_id: id, edit_docs: [...clear, ...docsRequests(body)] })
  if (!doc?.hasHeader) await addLetterhead(exec, id, body.paper, sealUrl())
  if (!doc?.hasFooter) await addTagline(exec, id)
  return id
}

export const docUrl = (docId: string) => `https://docs.google.com/document/d/${docId}/edit`
