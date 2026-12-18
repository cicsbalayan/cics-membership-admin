import "server-only"

import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { ledgerAuditLog, ledgerEvent, ledgerTransaction } from "@/lib/db/ledger-schema"
import { termRange, yearRange, type Term } from "@/lib/ledger/calendar"

/*
 * Console reads of the council ledger. Uncached: officers should see their
 * own change right away. The public site (Project C.L.E.A.R) caches its
 * reads and is told to refresh by lib/ledger/public-sync.ts.
 */

export type Period = { year: number; term: Term | "all" }

export function periodRange({ year, term }: Period) {
  return term === "all" ? yearRange(year) : termRange(year, term)
}

const tx = ledgerTransaction
const ev = ledgerEvent

const signed = sql<number>`CASE WHEN ${tx.kind} = 'collection' THEN ${tx.amountCentavos} ELSE -${tx.amountCentavos} END`

/** Carried over (everything before the period), collected, spent and the balance after it. */
export async function periodSummary(period: Period) {
  const { from, to } = periodRange(period)
  const [row] = await db
    .select({
      opening: sql<string>`COALESCE(SUM(${signed}) FILTER (WHERE ${tx.occurredOn} < ${from}), 0)`,
      collected: sql<string>`COALESCE(SUM(${tx.amountCentavos}) FILTER (WHERE ${tx.kind} = 'collection' AND ${tx.occurredOn} BETWEEN ${from} AND ${to}), 0)`,
      spent: sql<string>`COALESCE(SUM(${tx.amountCentavos}) FILTER (WHERE ${tx.kind} = 'expense' AND ${tx.occurredOn} BETWEEN ${from} AND ${to}), 0)`,
    })
    .from(tx)
    .where(lte(tx.occurredOn, to))
  const opening = Number(row?.opening ?? 0)
  const collected = Number(row?.collected ?? 0)
  const spent = Number(row?.spent ?? 0)
  return { opening, collected, spent, closing: opening + collected - spent }
}

/** A period's transactions, newest first, with how many students each fee covers. */
export async function listTransactions(period: Period) {
  const { from, to } = periodRange(period)
  return db
    .select({
      id: tx.id,
      occurredOn: tx.occurredOn,
      kind: tx.kind,
      category: tx.category,
      description: tx.description,
      amountCentavos: tx.amountCentavos,
      counterparty: tx.counterparty,
      reference: tx.reference,
      receiptUrl: tx.receiptUrl,
      eventId: tx.eventId,
      eventName: ev.name,
      payerCount: sql<number>`cardinality(${tx.payerSrCodes})`.mapWith(Number),
    })
    .from(tx)
    .leftJoin(ev, eq(ev.id, tx.eventId))
    .where(and(gte(tx.occurredOn, from), lte(tx.occurredOn, to)))
    .orderBy(desc(tx.occurredOn), desc(tx.createdAt))
    .limit(2000)
}

export type LedgerRow = Awaited<ReturnType<typeof listTransactions>>[number]

export async function getTransaction(id: string) {
  const [row] = await db.select().from(tx).where(eq(tx.id, id)).limit(1)
  return row ?? null
}

export async function recentActivity(limit = 200) {
  return db.select().from(ledgerAuditLog).orderBy(desc(ledgerAuditLog.createdAt)).limit(limit)
}

/** Events held in a period, with what was spent and collected for each. */
export async function eventsForPeriod(period: Period) {
  const { from, to } = periodRange(period)
  const rows = await db
    .select({
      id: ev.id,
      name: ev.name,
      heldOn: ev.heldOn,
      endsOn: ev.endsOn,
      description: ev.description,
      spent: sql<string>`COALESCE(SUM(${tx.amountCentavos}) FILTER (WHERE ${tx.kind} = 'expense'), 0)`,
      collected: sql<string>`COALESCE(SUM(${tx.amountCentavos}) FILTER (WHERE ${tx.kind} = 'collection'), 0)`,
      count: sql<string>`COUNT(${tx.id})`,
    })
    .from(ev)
    .leftJoin(tx, eq(tx.eventId, ev.id))
    .where(and(gte(ev.heldOn, from), lte(ev.heldOn, to)))
    .groupBy(ev.id)
    .orderBy(desc(ev.heldOn), asc(ev.name))
  return rows.map((r) => ({
    ...r,
    spent: Number(r.spent),
    collected: Number(r.collected),
    count: Number(r.count),
  }))
}

/** Every event, newest first, for the transaction form's picker. */
export async function eventOptions() {
  return db
    .select({ id: ev.id, name: ev.name, heldOn: ev.heldOn, academicYear: ev.academicYear })
    .from(ev)
    .orderBy(desc(ev.heldOn), asc(ev.name))
    .limit(1000)
}

export type EventOption = Awaited<ReturnType<typeof eventOptions>>[number]

export async function getEvent(id: string) {
  const [row] = await db.select().from(ev).where(eq(ev.id, id)).limit(1)
  return row ?? null
}
