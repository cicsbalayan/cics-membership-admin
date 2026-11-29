"use server"

import { refresh, updateTag } from "next/cache"
import { z } from "zod"

import { FLAG_KEYS, FLAG_MESSAGE_MAX, type FlagKey } from "@/lib/flag-info"
import { FLAGS_TAG, setFlag } from "@/lib/flags"
import { requireAdmin } from "@/lib/session"

const flagInput = z.object({
  key: z.enum(FLAG_KEYS),
  enabled: z.boolean(),
  message: z
    .string()
    .trim()
    .max(FLAG_MESSAGE_MAX, `Keep the message under ${FLAG_MESSAGE_MAX} characters.`),
})

export type FlagActionState = { error?: string; ok?: boolean }

/** Turns a switch on or off. The app and API pick it up within a minute or two. */
export async function updateFlag(input: {
  key: FlagKey
  enabled: boolean
  message: string
}): Promise<FlagActionState> {
  const session = await requireAdmin()
  const parsed = flagInput.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }

  const { key, enabled, message } = parsed.data
  await setFlag(key, enabled, message, session.user.id)
  updateTag(FLAGS_TAG)
  refresh()
  return { ok: true }
}
