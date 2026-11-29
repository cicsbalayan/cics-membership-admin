import "server-only"

import { eq } from "drizzle-orm"

import { db } from "@/lib/db"
import { integration } from "@/lib/db/schema"
import type { ComposioCreds } from "@/lib/integrations/composio"
import { DEFAULT_MODEL, type GeminiCreds } from "@/lib/integrations/gemini"
import { maskKey } from "@/lib/integrations/gemini-key"
import { seal, unseal } from "@/lib/integrations/secret-box"

/** Composio "user" the council's Google connections belong to, as in Tadone. */
export const COMPOSIO_USER_ID = "default"

/** Google apps the letters feature uses, with what each one is for. */
export const GOOGLE_TOOLKITS = {
  googledrive: { name: "Google Drive", use: "Find old letters to import." },
  googledocs: { name: "Google Docs", use: "Save letters as formatted Google Docs." },
} as const

export type GoogleToolkit = keyof typeof GOOGLE_TOOLKITS

type ComposioSecret = { apiKey: string; projectId: string }
type GeminiSecret = { apiKey: string; model: string }
type Key = "composio" | "gemini"

async function read<T>(key: Key) {
  const row = await db.query.integration.findFirst({ where: eq(integration.key, key) })
  if (!row) return null
  return { row, secret: unseal<T>(row.secret) }
}

export async function saveIntegration(key: Key, secret: ComposioSecret | GeminiSecret, info: Record<string, string>, userId: string) {
  const values = { secret: seal(secret), info, updatedBy: userId }
  await db
    .insert(integration)
    .values({ key, ...values })
    .onConflictDoUpdate({ target: integration.key, set: { ...values, updatedAt: new Date() } })
}

export async function removeIntegration(key: Key) {
  await db.delete(integration).where(eq(integration.key, key))
}

/** The console's Composio sign-in, else COMPOSIO_API_KEY from the environment. */
export async function composioCreds(): Promise<ComposioCreds | null> {
  const saved = await read<ComposioSecret>("composio")
  if (saved?.secret) return { ...saved.secret, userId: COMPOSIO_USER_ID }
  const apiKey = process.env.COMPOSIO_API_KEY?.trim()
  if (!apiKey) return null
  return {
    apiKey,
    projectId: process.env.COMPOSIO_PROJECT_ID?.trim() ?? "",
    userId: process.env.COMPOSIO_USER_ID?.trim() || COMPOSIO_USER_ID,
  }
}

/** The console's Gemini key, else GEMINI_API_KEY from the environment. */
export async function geminiCreds(): Promise<GeminiCreds | null> {
  const saved = await read<GeminiSecret>("gemini")
  if (saved?.secret) return saved.secret
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  return apiKey ? { apiKey, model: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL } : null
}

/** The model the console's saved key uses, if a key is saved. */
export async function savedGeminiModel() {
  return (await read<GeminiSecret>("gemini"))?.secret?.model ?? null
}

/** Called when Google retires the saved model and a newer one was picked. */
export async function setGeminiModel(model: string) {
  const saved = await read<GeminiSecret>("gemini")
  if (!saved?.secret) return
  await db
    .update(integration)
    .set({ secret: seal({ ...saved.secret, model }), info: { ...saved.row.info, model } })
    .where(eq(integration.key, "gemini"))
}

export type IntegrationStatus = {
  composio: { source: "console" | "env" | null; account: string; updatedAt: string | null; broken: boolean }
  gemini: { source: "console" | "env" | null; model: string; keyHint: string; updatedAt: string | null; broken: boolean }
}

/** What the console shows: never the keys themselves. */
export async function integrationStatus(): Promise<IntegrationStatus> {
  const [c, g] = await Promise.all([read<ComposioSecret>("composio"), read<GeminiSecret>("gemini")])
  const envGemini = process.env.GEMINI_API_KEY?.trim()
  return {
    composio: c?.secret
      ? {
          source: "console",
          account: [c.row.info.email, c.row.info.project].filter(Boolean).join(" · "),
          updatedAt: c.row.updatedAt.toISOString(),
          broken: false,
        }
      : {
          source: process.env.COMPOSIO_API_KEY?.trim() ? "env" : null,
          account: process.env.COMPOSIO_API_KEY?.trim() ? "COMPOSIO_API_KEY" : "",
          updatedAt: null,
          broken: !!c,
        },
    gemini: g?.secret
      ? {
          source: "console",
          model: g.secret.model,
          keyHint: maskKey(g.secret.apiKey),
          updatedAt: g.row.updatedAt.toISOString(),
          broken: false,
        }
      : {
          source: envGemini ? "env" : null,
          model: envGemini ? process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL : "",
          keyHint: envGemini ? maskKey(envGemini) : "",
          updatedAt: null,
          broken: !!g,
        },
  }
}
