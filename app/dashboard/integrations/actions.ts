"use server"

import { refresh } from "next/cache"

import {
  accountFor,
  checkLogin,
  cliKey,
  connectLink,
  connections,
  disconnect,
  ensureAuthConfig,
  startLogin,
  type ComposioAccount,
} from "@/lib/integrations/composio"
import { listModels, pickModel } from "@/lib/integrations/gemini"
import { findGeminiKey, maskKey } from "@/lib/integrations/gemini-key"
import {
  GOOGLE_TOOLKITS,
  composioCreds,
  removeIntegration,
  saveIntegration,
  savedGeminiModel,
  type GoogleToolkit,
} from "@/lib/integrations/store"
import { requireAdmin } from "@/lib/session"

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }

function failure(e: unknown): { ok: false; error: string } {
  console.error(e)
  return { ok: false, error: e instanceof Error ? e.message : "Something went wrong. Try again." }
}

async function saveComposio(account: ComposioAccount, userId: string) {
  await saveIntegration(
    "composio",
    { apiKey: account.apiKey, projectId: account.projectId },
    { email: account.email, project: account.projectName },
    userId
  )
}

/* ------------------------------ Composio ------------------------------ */

/** Starts "Sign in with Composio"; the browser opens `url` and polls finishComposioSignIn. */
export async function startComposioSignIn(): Promise<Result<{ id: string; url: string; expiresAt: number }>> {
  await requireAdmin()
  try {
    return { ok: true, ...(await startLogin()) }
  } catch (e) {
    return failure(e)
  }
}

export async function finishComposioSignIn(sessionId: string): Promise<Result<{ done: boolean }>> {
  const session = await requireAdmin()
  try {
    const account = await checkLogin(sessionId)
    if (!account) return { ok: true, done: false }
    await saveComposio(account, session.user.id)
    refresh()
    return { ok: true, done: true }
  } catch (e) {
    return failure(e)
  }
}

/** Reuses `composio login` from the computer running the console (local dev). */
export async function adoptComposioCli(): Promise<Result> {
  const session = await requireAdmin()
  try {
    const key = await cliKey()
    if (!key) return { ok: false, error: "No Composio CLI login on this computer. Use Sign in with Composio." }
    await saveComposio(await accountFor(key), session.user.id)
    refresh()
    return { ok: true }
  } catch (e) {
    return failure(e)
  }
}

export async function signOutComposio(): Promise<Result> {
  await requireAdmin()
  await removeIntegration("composio")
  refresh()
  return { ok: true }
}

const isToolkit = (t: string): t is GoogleToolkit => t in GOOGLE_TOOLKITS

/** Which Google apps the council has connected through Composio. */
export async function googleStatus(): Promise<Result<{ connected: GoogleToolkit[] }>> {
  await requireAdmin()
  try {
    const creds = await composioCreds()
    if (!creds) return { ok: true, connected: [] }
    const active = await connections(creds)
    return { ok: true, connected: Object.keys(active).filter(isToolkit) }
  } catch (e) {
    return failure(e)
  }
}

/** A Google sign-in page for one app; the browser polls googleStatus until it shows up. */
export async function connectGoogle(toolkit: string): Promise<Result<{ url: string }>> {
  await requireAdmin()
  if (!isToolkit(toolkit)) return { ok: false, error: "Unknown app." }
  try {
    const creds = await composioCreds()
    if (!creds) return { ok: false, error: "Sign in with Composio first." }
    return { ok: true, url: await connectLink(creds, await ensureAuthConfig(creds, toolkit)) }
  } catch (e) {
    return failure(e)
  }
}

export async function disconnectGoogle(toolkit: string): Promise<Result> {
  await requireAdmin()
  if (!isToolkit(toolkit)) return { ok: false, error: "Unknown app." }
  try {
    const creds = await composioCreds()
    const id = creds && (await connections(creds))[toolkit]
    if (creds && id) await disconnect(creds, id)
    refresh()
    return { ok: true }
  } catch (e) {
    return failure(e)
  }
}

/* ------------------------------- Gemini ------------------------------- */

/** Checks a copied or pasted key with Google, picks a model it can use, and saves both. */
export async function saveGeminiKey(text: string): Promise<Result<{ model: string; hint: string }>> {
  const session = await requireAdmin()
  const key = findGeminiKey(text.slice(0, 2000))
  if (!key) return { ok: false, error: "That doesn't look like a Gemini API key." }
  try {
    // Keep a model the council already uses; a first key gets the newest Flash.
    const model = pickModel(await listModels(key), (await savedGeminiModel()) ?? "")
    await saveIntegration("gemini", { apiKey: key, model }, { model, key: maskKey(key) }, session.user.id)
    refresh()
    return { ok: true, model, hint: maskKey(key) }
  } catch (e) {
    return failure(e)
  }
}

export async function removeGeminiKey(): Promise<Result> {
  await requireAdmin()
  await removeIntegration("gemini")
  refresh()
  return { ok: true }
}
