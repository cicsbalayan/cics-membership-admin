import "server-only"

import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm"

import { db } from "@/lib/db"
import { membership, user, type MembershipStatus } from "@/lib/db/schema"
import { studentAccounts } from "@/lib/roles"

export type StatusFilter = MembershipStatus | "all"

export function parseStatus(value: unknown, fallback: StatusFilter): StatusFilter {
  return value === "pending" ||
    value === "approved" ||
    value === "rejected" ||
    value === "all"
    ? value
    : fallback
}

const listColumns = {
  id: membership.id,
  fullName: membership.fullName,
  srCode: membership.srCode,
  program: membership.program,
  yearLevel: membership.yearLevel,
  section: membership.section,
  contactNumber: membership.contactNumber,
  academicYear: membership.academicYear,
  status: membership.status,
  memberNo: membership.memberNo,
  submittedAt: membership.submittedAt,
  reviewedAt: membership.reviewedAt,
  email: user.email,
}

function searchFilter(q: string | undefined): SQL | undefined {
  const term = q?.trim()
  if (!term) return undefined
  const like = `%${term.replace(/[%_]/g, "\\$&")}%`
  return or(
    ilike(membership.fullName, like),
    ilike(membership.srCode, like),
    ilike(user.email, like),
    ilike(membership.memberNo, like)
  )
}

export async function listMemberships({
  status,
  q,
  limit = 200,
}: {
  status: StatusFilter
  q?: string
  limit?: number
}) {
  const where = and(
    status === "all" ? undefined : eq(membership.status, status),
    searchFilter(q)
  )
  return db
    .select(listColumns)
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(where)
    .orderBy(
      status === "approved" ? membership.memberNo : desc(membership.submittedAt)
    )
    .limit(limit)
}

export type MembershipRow = Awaited<ReturnType<typeof listMemberships>>[number]

export async function getMembership(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const [row] = await db
    .select({
      ...listColumns,
      userId: membership.userId,
      reviewNote: membership.reviewNote,
      verifyCode: membership.verifyCode,
      accountName: user.name,
      accountCreatedAt: user.createdAt,
    })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(eq(membership.id, id))
  if (!row) return null

  const reviewer = row.reviewedAt
    ? await db
        .select({ name: user.name })
        .from(membership)
        .innerJoin(user, eq(user.id, membership.reviewedBy))
        .where(eq(membership.id, id))
    : []
  return { ...row, reviewerName: reviewer[0]?.name ?? null }
}

export async function getStats() {
  const [byStatus, byYear, students] = await Promise.all([
    db
      .select({ status: membership.status, n: count() })
      .from(membership)
      .groupBy(membership.status),
    db
      .select({ yearLevel: membership.yearLevel, n: count() })
      .from(membership)
      .where(eq(membership.status, "approved"))
      .groupBy(membership.yearLevel),
    db
      .select({ n: count() })
      .from(user)
      .where(studentAccounts()),
  ])
  const status = { pending: 0, approved: 0, rejected: 0 }
  for (const r of byStatus) status[r.status] = r.n
  const years = [1, 2, 3, 4].map(
    (y) => byYear.find((r) => r.yearLevel === y)?.n ?? 0
  )
  return { status, years, accounts: students[0]?.n ?? 0 }
}

export async function getByVerifyCode(code: string) {
  if (!/^[0-9A-Z]{6,32}$/.test(code)) return null
  const [row] = await db
    .select({
      fullName: membership.fullName,
      memberNo: membership.memberNo,
      program: membership.program,
      yearLevel: membership.yearLevel,
      section: membership.section,
      academicYear: membership.academicYear,
      status: membership.status,
      reviewedAt: membership.reviewedAt,
    })
    .from(membership)
    .where(eq(membership.verifyCode, code))
  return row ?? null
}
