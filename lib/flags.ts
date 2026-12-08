import "server-only"

import { eq } from "drizzle-orm"
import { cacheLife, cacheTag } from "next/cache"

import { db } from "@/lib/db"
import { featureFlag, user } from "@/lib/db/schema"
import { FLAG_KEYS, flagDefault, flagInfo, type FlagKey } from "@/lib/flag-info"

/** Cache tag for getFlags(); setting a flag must call updateTag(FLAGS_TAG). */
export const FLAGS_TAG = "flags"

export type FlagState = {
  enabled: boolean
  /** What students see while it's off; null while it's on. */
  message: string | null
}

export type Flags = Record<FlagKey, FlagState>

/**
 * Every switch, as the app and the API see it. Cached so the public config
 * endpoint and the per-request checks don't wake the database; flipping a
 * switch in the console refreshes it right away.
 */
export async function getFlags(): Promise<Flags> {
  "use cache"
  cacheTag(FLAGS_TAG)
  cacheLife("hours")
  const rows = await db
    .select({ key: featureFlag.key, enabled: featureFlag.enabled, message: featureFlag.message })
    .from(featureFlag)
  const byKey = new Map(rows.map((r) => [r.key, r]))
  return Object.fromEntries(
    FLAG_KEYS.map((key) => {
      const row = byKey.get(key)
      const enabled = row?.enabled ?? flagDefault(key)
      return [
        key,
        {
          enabled,
          message: enabled ? null : row?.message?.trim() || flagInfo[key].defaultMessage,
        },
      ]
    })
  ) as Flags
}

/**
 * Guard for the mobile API. Returns a 503 for the first switch that's off,
 * or null when the request may go ahead. The app reads `flag` to show the
 * right screen; older builds just show `error`.
 */
export async function blockedBy(...keys: FlagKey[]): Promise<Response | null> {
  const flags = await getFlags()
  const off = keys.find((key) => !flags[key].enabled)
  if (!off) return null
  return Response.json({ error: flags[off].message, flag: off }, { status: 503 })
}

/** For the console: every switch with who flipped it last. Uncached. */
export async function listFlags() {
  const rows = await db
    .select({
      key: featureFlag.key,
      enabled: featureFlag.enabled,
      message: featureFlag.message,
      updatedAt: featureFlag.updatedAt,
      updatedBy: user.name,
    })
    .from(featureFlag)
    .leftJoin(user, eq(user.id, featureFlag.updatedBy))
  const byKey = new Map(rows.map((r) => [r.key, r]))
  return FLAG_KEYS.map((key) => {
    const row = byKey.get(key)
    return {
      key,
      enabled: row?.enabled ?? flagDefault(key),
      message: row?.message ?? "",
      updatedAt: row?.updatedAt ?? null,
      updatedBy: row?.updatedBy ?? null,
    }
  })
}

export type FlagRow = Awaited<ReturnType<typeof listFlags>>[number]

export async function setFlag(key: FlagKey, enabled: boolean, message: string, by: string) {
  const values = { enabled, message: message.trim() || null, updatedBy: by, updatedAt: new Date() }
  await db
    .insert(featureFlag)
    .values({ key, ...values })
    .onConflictDoUpdate({ target: featureFlag.key, set: values })
}
