import "server-only"

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto"

/**
 * Seals API keys before they go into the database, with a key derived from
 * BETTER_AUTH_SECRET. Rotating that secret makes old rows unreadable, which
 * just means signing in to Composio and Gemini again.
 */
function key() {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set.")
  return Buffer.from(hkdfSync("sha256", secret, "cics-membership-admin", "integration-secrets", 32))
}

export function seal(value: unknown): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key(), iv)
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()])
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".")
}

/** The sealed value, or null when it was sealed with another secret or is damaged. */
export function unseal<T>(sealed: string): T | null {
  const [version, iv, tag, data] = sealed.split(".")
  if (version !== "v1" || !iv || !tag || !data) return null
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"))
    decipher.setAuthTag(Buffer.from(tag, "base64url"))
    const text = Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8")
    return JSON.parse(text) as T
  } catch {
    return null
  }
}
