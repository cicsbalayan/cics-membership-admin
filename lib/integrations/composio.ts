import "server-only"

import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

/**
 * Composio v3 REST client, ported from Tadone's Composio.kt. Google auth is
 * managed by Composio; the console only keeps a user API key (uak_…) from
 * "Sign in with Composio", or a project key (ak_…) from the environment.
 */
const API = "https://backend.composio.dev/api/v3"
const LOGIN_API = "https://backend.composio.dev/api/v3.1"
const LOGIN_WEB = "https://dashboard.composio.dev/"

export class ComposioError extends Error {}

export type ComposioCreds = { apiKey: string; projectId: string; userId: string }

export type ComposioAccount = { apiKey: string; projectId: string; projectName: string; email: string }

type Json = Record<string, unknown>

function headersFor(creds: Pick<ComposioCreds, "apiKey" | "projectId">): Record<string, string> {
  // A user key is scoped to a project by header; a project key works on its own.
  if (creds.apiKey.startsWith("uak_")) {
    return { "x-user-api-key": creds.apiKey, ...(creds.projectId ? { "x-project-id": creds.projectId } : {}) }
  }
  return { "x-api-key": creds.apiKey }
}

async function request(url: string, init: RequestInit & { what: string }): Promise<Json> {
  const res = await fetch(url, { ...init, cache: "no-store", signal: init.signal ?? AbortSignal.timeout(60_000) })
  const text = await res.text()
  let body: unknown = text
  try {
    body = JSON.parse(text)
  } catch {}
  if (!res.ok) {
    const err = (body as Json | null)?.error
    const message =
      (typeof err === "object" && err && typeof (err as Json).message === "string" && (err as Json).message) ||
      (typeof err === "string" && err) ||
      text.slice(0, 200)
    throw new ComposioError(`${init.what} failed (${res.status}): ${message}`)
  }
  return (typeof body === "object" && body ? body : {}) as Json
}

function call(creds: ComposioCreds, method: string, path: string, body?: unknown) {
  return request(`${API}${path}`, {
    method,
    what: "Composio",
    headers: { ...headersFor(creds), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
}

const APP_NAMES: Record<string, string> = { GOOGLEDRIVE: "Google Drive", GOOGLEDOCS: "Google Docs" }

/** Runs a tool and returns its `data`. */
export async function execute(creds: ComposioCreds, slug: string, args: Json): Promise<Json> {
  const res = await call(creds, "POST", `/tools/execute/${slug}`, {
    user_id: creds.userId,
    arguments: args,
    version: "latest",
  }).catch((e: unknown) => {
    if (e instanceof Error && e.message.includes("No connected account")) {
      const app = APP_NAMES[slug.split("_")[0]] ?? "this app"
      throw new ComposioError(`Connect ${app} on the Integrations page first.`)
    }
    throw e
  })
  if (res.successful === false) {
    const err = res.error
    throw new ComposioError(typeof err === "string" ? err : `${slug} failed`)
  }
  return (res.data ?? {}) as Json
}

/** An enabled auth config for the toolkit, creating a Composio-managed one if needed. */
export async function ensureAuthConfig(creds: ComposioCreds, toolkit: string) {
  const list = await call(creds, "GET", `/auth_configs?toolkit_slug=${encodeURIComponent(toolkit)}`)
  const items = (list.items as Json[] | undefined) ?? []
  const enabled = items.find((i) => String(i.status ?? "").toUpperCase() !== "DISABLED")
  if (typeof enabled?.id === "string") return enabled.id
  const made = await call(creds, "POST", "/auth_configs", {
    toolkit: { slug: toolkit },
    auth_config: { type: "use_composio_managed_auth" },
  })
  const id = (made.auth_config as Json | undefined)?.id ?? made.id
  if (typeof id !== "string") throw new ComposioError(`Composio did not return an auth config for ${toolkit}.`)
  return id
}

/** A page where the officer signs in to the toolkit's Google account. */
export async function connectLink(creds: ComposioCreds, authConfigId: string) {
  const res = await call(creds, "POST", "/connected_accounts/link", {
    auth_config_id: authConfigId,
    user_id: creds.userId,
  })
  const url = res.redirect_url ?? res.redirectUrl
  if (typeof url !== "string") throw new ComposioError("Composio did not return a sign-in link.")
  return url
}

/** Active connections: toolkit slug -> connected account id. */
export async function connections(creds: ComposioCreds): Promise<Record<string, string>> {
  const res = await call(
    creds,
    "GET",
    `/connected_accounts?user_ids=${encodeURIComponent(creds.userId)}&statuses=ACTIVE&limit=100`
  )
  const out: Record<string, string> = {}
  for (const item of (res.items as Json[] | undefined) ?? []) {
    const slug = (item.toolkit as Json | undefined)?.slug
    if (typeof slug === "string" && typeof item.id === "string" && !out[slug]) out[slug] = item.id
  }
  return out
}

export async function disconnect(creds: ComposioCreds, connectedAccountId: string) {
  await call(creds, "DELETE", `/connected_accounts/${encodeURIComponent(connectedAccountId)}`)
}

/* ------------------------------------------------------------------ */
/* Sign in with Composio: the same browser flow as `composio login`    */
/* ------------------------------------------------------------------ */

export type LoginSession = { id: string; url: string; expiresAt: number }

export async function startLogin(): Promise<LoginSession> {
  const s = await request(`${LOGIN_API}/cli/create-session`, {
    method: "POST",
    what: "Composio sign-in",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ scope: "user" }),
  })
  if (typeof s.id !== "string") throw new ComposioError("Composio did not return a sign-in session.")
  const expires = typeof s.expiresAt === "string" ? Date.parse(s.expiresAt) : NaN
  return {
    id: s.id,
    url: `${LOGIN_WEB}?cliKey=${encodeURIComponent(s.id)}`,
    expiresAt: Number.isFinite(expires) ? expires : Date.now() + 10 * 60_000,
  }
}

/** The account once the browser sign-in is done, or null while it is still waiting. */
export async function checkLogin(sessionId: string): Promise<ComposioAccount | null> {
  const r = await request(`${LOGIN_API}/cli/get-session?id=${encodeURIComponent(sessionId)}`, {
    what: "Composio sign-in",
  })
  if (r.status !== "linked") return null
  if (typeof r.api_key !== "string") throw new ComposioError("Sign-in finished but Composio sent no key.")
  const email = (r.account as Json | undefined)?.email
  return accountFor(r.api_key, typeof email === "string" ? email : "")
}

/** Resolves the default project for a user API key. */
export async function accountFor(userApiKey: string, email = ""): Promise<ComposioAccount> {
  const info = await request(`${LOGIN_API}/auth/session/info`, {
    what: "Composio account lookup",
    headers: { "x-user-api-key": userApiKey },
  })
  const project = info.project as Json | undefined
  if (!project) throw new ComposioError("Your Composio account has no project yet. Create one at dashboard.composio.dev.")
  const member = info.org_member as Json | undefined
  return {
    apiKey: userApiKey,
    projectId: String(project.nano_id ?? project.id ?? ""),
    projectName: String(project.name ?? ""),
    email: email || String(member?.email ?? ""),
  }
}

/** The `composio login` key on the machine running the console (local dev only). */
export async function cliKey(): Promise<string | null> {
  if (process.env.VERCEL) return null
  try {
    const data = JSON.parse(await readFile(join(homedir(), ".composio", "user_data.json"), "utf8")) as Json
    return typeof data.api_key === "string" && data.api_key ? data.api_key : null
  } catch {
    return null
  }
}
