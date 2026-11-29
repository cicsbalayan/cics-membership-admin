import "server-only"

import { desc, eq } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/lib/db"
import { letter, user, type Letter } from "@/lib/db/schema"
import type { LetterSigner } from "@/lib/letters/model"

const uuid = z.uuid()

export type LetterRow = Pick<Letter, "id" | "title" | "preset" | "docId" | "updatedAt"> & {
  updatedByName: string | null
}

export async function listLetters(): Promise<LetterRow[]> {
  return db
    .select({
      id: letter.id,
      title: letter.title,
      preset: letter.preset,
      docId: letter.docId,
      updatedAt: letter.updatedAt,
      updatedByName: user.name,
    })
    .from(letter)
    .leftJoin(user, eq(user.id, letter.updatedBy))
    .orderBy(desc(letter.updatedAt))
    .limit(200)
}

export async function getLetter(id: string) {
  if (!uuid.safeParse(id).success) return null
  return (await db.query.letter.findFirst({ where: eq(letter.id, id) })) ?? null
}

/** Recipients and signers of recent letters, newest first, so new letters can reuse their names. */
export async function knownPeople(): Promise<LetterSigner[]> {
  const rows = await db
    .select({ body: letter.body })
    .from(letter)
    .orderBy(desc(letter.updatedAt))
    .limit(20)
  return rows.flatMap(({ body }) => [{ label: "", ...body.recipient }, ...body.signers])
}
