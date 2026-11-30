import "server-only"

import { and, asc, count, desc, eq, inArray, notInArray, sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { printJob } from "@/lib/db/print-schema"
import { membership, service, user } from "@/lib/db/schema"
import { ACTIVE_PRINT_STATUSES } from "@/lib/print-info"

const jobColumns = {
  job: printJob,
  studentName: user.name,
  studentEmail: user.email,
  srCode: membership.srCode,
  memberNo: membership.memberNo,
  membershipId: membership.id,
  deskTitle: service.title,
}

function jobsQuery() {
  return db
    .select(jobColumns)
    .from(printJob)
    .innerJoin(user, eq(user.id, printJob.userId))
    .innerJoin(service, eq(service.id, printJob.serviceId))
    .leftJoin(membership, eq(membership.userId, printJob.userId))
}

/**
 * Jobs for the console. "active": what the council still has to do, oldest
 * first and grouped by stage. "history": finished ones, newest first.
 */
export async function listPrintJobs(view: "active" | "history") {
  const active = [...ACTIVE_PRINT_STATUSES]
  if (view === "active") {
    return jobsQuery()
      .where(inArray(printJob.status, active))
      .orderBy(
        sql`case ${printJob.status} when 'sent' then 0 when 'printing' then 1 else 2 end`,
        asc(printJob.createdAt)
      )
      .limit(200)
  }
  return jobsQuery()
    .where(notInArray(printJob.status, active))
    .orderBy(desc(printJob.updatedAt))
    .limit(100)
}

export type PrintJobRow = Awaited<ReturnType<typeof listPrintJobs>>[number]

export async function getPrintJob(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const [row] = await jobsQuery().where(eq(printJob.id, id)).limit(1)
  if (!row) return null
  const desk = await db.query.service.findFirst({
    where: eq(service.id, row.job.serviceId),
    columns: { pricing: true },
  })
  return { ...row, pricing: desk?.pricing ?? null }
}

/** Jobs waiting at each stage, for the page header. */
export async function printJobCounts() {
  const rows = await db
    .select({ status: printJob.status, n: count() })
    .from(printJob)
    .where(inArray(printJob.status, [...ACTIVE_PRINT_STATUSES]))
    .groupBy(printJob.status)
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<string, number>>
}

/** Print desks and their price lists, for the walk-in calculator. */
export async function listPrintDesks() {
  return db
    .select({ id: service.id, title: service.title, pricing: service.pricing, status: service.status })
    .from(service)
    .where(and(eq(service.kind, "print")))
    .orderBy(asc(service.position), asc(service.createdAt))
}
