import "server-only"

import { and, eq, sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { tryonUsage } from "@/lib/db/tryon-schema"

/**
 * Virtual try-on for active members. The picture is made by vfit, the
 * council's own try-on model (FASHN VTON v1.5 on Modal's free GPU credits),
 * so there is no per-use fee, only a daily limit per member to keep the
 * monthly credits from running out. Photos pass through and are never stored.
 *
 * Env: VFIT_URL (the URL `modal deploy` printed), VFIT_API_KEY (one of the
 * keys in vfit's VFIT_API_KEYS secret), optional VFIT_MODEL (an adapter name,
 * default "base") and TRYON_DAILY_LIMIT (default 10, 0 means no limit).
 */

export const TRYON_CATEGORIES = ["tops", "bottoms", "one-pieces"] as const
export const GARMENT_PHOTO_TYPES = ["model", "flat-lay"] as const
/** The app shrinks photos to ~1280px JPEGs first, so real ones are far smaller. */
export const TRYON_MAX_BYTES = 3 * 1024 * 1024
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]
/** A cold GPU start plus the render can take a while; Vercel allows 300 s. */
const TIMEOUT_MS = 280_000
const DEFAULT_DAILY_LIMIT = 10

export type TryOnCategory = (typeof TRYON_CATEGORIES)[number]
export type GarmentPhotoType = (typeof GARMENT_PHOTO_TYPES)[number]

export type TryOnInput = {
  person: File
  garment: File
  category: TryOnCategory
  garmentPhotoType: GarmentPhotoType
}

export class TryOnError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

function config() {
  const url = process.env.VFIT_URL?.trim().replace(/\/+$/, "")
  const key = process.env.VFIT_API_KEY?.trim()
  const model = process.env.VFIT_MODEL?.trim() || "base"
  return url && key ? { url, key, model } : null
}

export function tryOnReady() {
  return config() !== null
}

/** Try-ons each member gets per day; 0 means no limit. */
export function dailyLimit() {
  const raw = Number.parseInt(process.env.TRYON_DAILY_LIMIT ?? "", 10)
  return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_DAILY_LIMIT
}

/** Today in the Philippines as YYYY-MM-DD, so the limit resets at local midnight. */
function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date())
}

const forToday = (userId: string) => and(eq(tryonUsage.userId, userId), eq(tryonUsage.day, today()))

export async function usedToday(userId: string) {
  const row = await db.query.tryonUsage.findFirst({ where: forToday(userId), columns: { count: true } })
  return row?.count ?? 0
}

/**
 * Takes one of today's try-ons in a single statement, so two at once can't
 * both squeeze past the limit. Returns how many are left (null = no limit),
 * or false when today's are used up.
 */
export async function claimTryOn(userId: string): Promise<number | null | false> {
  const limit = dailyLimit()
  const rows = await db
    .insert(tryonUsage)
    .values({ userId, day: today(), count: 1 })
    .onConflictDoUpdate({
      target: [tryonUsage.userId, tryonUsage.day],
      set: { count: sql`${tryonUsage.count} + 1` },
      setWhere: limit > 0 ? sql`${tryonUsage.count} < ${limit}` : undefined,
    })
    .returning({ count: tryonUsage.count })
  if (rows.length === 0) return false
  return limit > 0 ? Math.max(0, limit - rows[0].count) : null
}

/** Gives a try-on back when the picture couldn't be made. */
export async function refundTryOn(userId: string) {
  await db
    .update(tryonUsage)
    .set({ count: sql`greatest(${tryonUsage.count} - 1, 0)` })
    .where(forToday(userId))
}

function oneOf<T extends string>(value: FormDataEntryValue | null, options: readonly T[], fallback?: T) {
  if (value === null && fallback) return fallback
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : null
}

function photo(value: FormDataEntryValue | null, what: string): File | string {
  if (!(value instanceof File) || value.size === 0) return `Add a photo of ${what}.`
  if (value.size > TRYON_MAX_BYTES) return `The photo of ${what} is too large. Pick a smaller one.`
  if (value.type && !IMAGE_TYPES.includes(value.type)) return `The photo of ${what} must be a JPEG, PNG or WebP.`
  return value
}

/** Reads the app's multipart form. Returns the input, or a message for the student. */
export function parseTryOnForm(form: FormData): TryOnInput | string {
  const person = photo(form.get("person"), "yourself")
  if (typeof person === "string") return person
  const garment = photo(form.get("garment"), "the clothes")
  if (typeof garment === "string") return garment
  const category = oneOf(form.get("category"), TRYON_CATEGORIES)
  if (!category) return "Choose what kind of clothing it is."
  const garmentPhotoType = oneOf(form.get("garmentPhotoType"), GARMENT_PHOTO_TYPES, "model")
  if (!garmentPhotoType) return "Say whether the clothes are worn by someone or laid flat."
  return { person, garment, category, garmentPhotoType }
}

/** Asks vfit for the picture. Returns it as a JPEG data URL. */
export async function renderTryOn(input: TryOnInput): Promise<string> {
  const cfg = config()
  if (!cfg) throw new TryOnError(503, "Virtual try-on isn't set up yet. Check back soon.")

  const body = new FormData()
  body.append("person", input.person, "person.jpg")
  body.append("garment", input.garment, "garment.jpg")
  body.append("category", input.category)
  body.append("garment_photo_type", input.garmentPhotoType)
  body.append("model", cfg.model)
  body.append("format", "jpeg")

  let res: Response
  try {
    res = await fetch(`${cfg.url}/v1/tryon`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.key}` },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new TryOnError(502, "The try-on server is waking up or busy. Try again in a minute.")
  }

  if (!res.ok) {
    const detail = await res
      .json()
      .then((b: { detail?: unknown }) => (typeof b.detail === "string" ? b.detail : ""))
      .catch(() => "")
    console.error(`vfit answered ${res.status}: ${detail}`)
    if (res.status === 400) throw new TryOnError(422, "That photo couldn't be read. Try a different one.")
    if (res.status === 413) throw new TryOnError(413, "That photo is too large. Pick a smaller one.")
    if (res.status === 401 || res.status === 404) {
      throw new TryOnError(503, "Virtual try-on isn't set up correctly. The council has been told.")
    }
    throw new TryOnError(502, "The try-on server couldn't make the picture. Try again in a minute.")
  }

  const bytes = Buffer.from(await res.arrayBuffer())
  const type = res.headers.get("content-type")?.split(";")[0] || "image/jpeg"
  return `data:${type};base64,${bytes.toString("base64")}`
}
