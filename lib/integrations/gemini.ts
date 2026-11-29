import "server-only"

/** For a GEMINI_API_KEY from the environment; a retired model is swapped for the newest Flash on first use. */
export const DEFAULT_MODEL = "gemini-3.5-flash"

const API = "https://generativelanguage.googleapis.com/v1beta"

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
  }
}

export type GeminiCreds = { apiKey: string; model: string }

/** Models this key can call generateContent on. Throws when Google rejects the key. */
export async function listModels(apiKey: string): Promise<string[]> {
  const res = await fetch(`${API}/models?pageSize=200`, {
    headers: { "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  })
  if (!res.ok) {
    throw new GeminiError(
      res.status === 400 || res.status === 401 || res.status === 403
        ? "Google rejected that key. Copy it again from AI Studio."
        : `Couldn't check the key (${res.status}).`,
      res.status
    )
  }
  const body = (await res.json()) as {
    models?: { name?: string; supportedGenerationMethods?: string[] }[]
  }
  return (body.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => (m.name ?? "").replace(/^models\//, ""))
    .filter(Boolean)
}

/** Keeps `current` when the key can use it, else the newest plain "flash" model (same rule as Tadone). */
export function pickModel(available: string[], current: string) {
  if (available.includes(current)) return current
  const skip = ["lite", "tts", "image", "preview", "exp", "live", "audio", "embedding", "thinking"]
  const version = (name: string) => Number(/gemini-(\d+(?:\.\d+)?)/.exec(name)?.[1] ?? 0)
  const flash = available
    .filter((m) => m.startsWith("gemini-") && m.includes("flash") && !skip.some((s) => m.includes(s)))
    .sort((a, b) => version(b) - version(a))
  return flash[0] ?? available.find((m) => m.startsWith("gemini-")) ?? current
}

/** Statuses worth retrying on another model: retired, rate-limited, overloaded, timed out. */
export const RETRYABLE = [404, 429, 500, 503, 504]

/**
 * Models to try when `failed` is busy or retired: the newest other Flash
 * model, then the newest Flash-Lite, which Google keeps answering under load.
 */
export function fallbackModels(available: string[], failed: string) {
  const skip = ["tts", "image", "preview", "exp", "live", "audio", "embedding", "thinking", "omni"]
  const version = (name: string) => Number(/gemini-(\d+(?:\.\d+)?)/.exec(name)?.[1] ?? 0)
  const usable = available
    .filter((m) => m !== failed && m.startsWith("gemini-") && m.includes("flash") && !skip.some((s) => m.includes(s)))
    .sort((a, b) => version(b) - version(a))
  const full = usable.filter((m) => !m.includes("lite"))
  const lite = usable.filter((m) => m.includes("lite"))
  return [full[0], lite[0]].filter((m): m is string => !!m)
}

/** A JSON schema in Gemini's OpenAPI subset. */
export type GeminiSchema = {
  type: "OBJECT" | "ARRAY" | "STRING"
  description?: string
  properties?: Record<string, GeminiSchema>
  required?: string[]
  items?: GeminiSchema
}

/** One request that must come back as JSON matching `schema`. */
export async function generateJson<T>(
  creds: GeminiCreds,
  req: { system: string; prompt: string; schema: GeminiSchema }
): Promise<T> {
  const res = await fetch(`${API}/models/${encodeURIComponent(creds.model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": creds.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts: [{ text: req.prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
        responseSchema: req.schema,
      },
    }),
    signal: AbortSignal.timeout(35_000),
    cache: "no-store",
  }).catch((e: unknown) => {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")
    throw new GeminiError(timedOut ? `${creds.model} took too long to answer.` : "Couldn't reach Gemini.", 504)
  })
  const raw = await res.text()
  if (!res.ok) {
    let message = raw.slice(0, 300)
    try {
      message = (JSON.parse(raw) as { error?: { message?: string } }).error?.message ?? message
    } catch {}
    throw new GeminiError(`Gemini error ${res.status}: ${message}`, res.status)
  }
  const body = JSON.parse(raw) as {
    promptFeedback?: { blockReason?: string }
    candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[]
  }
  const cand = body.candidates?.[0]
  const text = (cand?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("")
    .trim()
  if (body.promptFeedback?.blockReason || !text) {
    throw new GeminiError("Gemini didn't write anything for that. Try rewording the brief.", 422)
  }
  try {
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as T
  } catch {
    throw new GeminiError("Gemini's answer wasn't readable. Try again.", 502)
  }
}
