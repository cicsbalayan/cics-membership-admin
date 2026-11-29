/** Shared by the browser (spotting a copied key) and the server (checking it). */
export const GEMINI_KEY_PAGE = "https://aistudio.google.com/apikey"

/** AI Studio hands out classic "AIza…" keys and newer "AQ.…" ones. */
const KEY_PATTERN = /\b(AIza[0-9A-Za-z_-]{35}|AQ\.[0-9A-Za-z_-]{30,200})(?![0-9A-Za-z_-])/

export function findGeminiKey(text: string | null | undefined) {
  return text ? (KEY_PATTERN.exec(text)?.[1] ?? null) : null
}

/** "AIza…f3Kq": enough to recognise a key without showing it. */
export function maskKey(key: string) {
  return `${key.slice(0, 4)}…${key.slice(-4)}`
}
