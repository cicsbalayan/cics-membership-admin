"use client"

import Link from "next/link"
import { useDeferredValue, useMemo, useState } from "react"

import { DeleteTransactionButton } from "@/components/ledger/delete-buttons"
import { EmptyState, buttonStyles, inputStyles } from "@/components/ui"
import { formatDate } from "@/lib/ledger/calendar"
import { KIND_LABEL, MEMBERSHIP_CATEGORY, formatPeso, type Kind } from "@/lib/ledger/money"
import type { LedgerRow } from "@/lib/ledger/queries"
import { cn } from "@/lib/utils"

type Filter = "all" | Kind

const small = "h-8 px-3 text-[13px]"

/** A period's transactions with search, a kind filter, and edit/delete on each row. */
export function TransactionList({ rows, emptyText }: { rows: LedgerRow[]; emptyText: string }) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const q = useDeferredValue(query.trim().toLowerCase())

  const shown = useMemo(
    () =>
      rows.filter((t) => {
        if (filter !== "all" && t.kind !== filter) return false
        if (!q) return true
        return [t.description, t.category, t.counterparty, t.reference, t.eventName]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q))
      }),
    [rows, filter, q]
  )

  if (rows.length === 0) return <EmptyState>{emptyText}</EmptyState>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-[12px] border border-line bg-sunken p-1" role="group" aria-label="Show">
          {(["all", "collection", "expense"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors",
                filter === f ? "bg-surface text-ink shadow-raised" : "text-muted hover:text-ink"
              )}
            >
              {f === "all" ? "All" : `${KIND_LABEL[f]}s`}
            </button>
          ))}
        </div>
        <label className="w-full sm:w-72">
          <span className="sr-only">Search transactions</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search description, category, reference"
            className={inputStyles}
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <EmptyState>No transactions match. Clear the search or pick another filter.</EmptyState>
      ) : (
        <ul className="panel divide-y divide-line overflow-hidden">
          {shown.map((t) => (
            <Row key={t.id} t={t} />
          ))}
        </ul>
      )}
    </div>
  )
}

function Row({ t }: { t: LedgerRow }) {
  const isIn = t.kind === "collection"
  return (
    <li className="relative grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3.5 pr-5 pl-6 md:grid-cols-[6.5rem_1fr_auto] md:items-baseline">
      <span
        aria-hidden
        className={cn("absolute top-3.5 bottom-3.5 left-0 w-1 rounded-r-full", isIn ? "bg-green" : "bg-red")}
      />
      <time dateTime={t.occurredOn} className="col-span-2 font-mono text-xs text-muted md:col-span-1">
        {formatDate(t.occurredOn)}
      </time>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-pretty">{t.description}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
          <span>
            {KIND_LABEL[t.kind]}, {t.category.toLowerCase()}
          </span>
          {t.eventName && <span>For {t.eventName}</span>}
          {t.counterparty && (
            <span>
              {isIn ? "From" : "To"} {t.counterparty}
            </span>
          )}
          {t.reference && <span>Ref. {t.reference}</span>}
          {t.category === MEMBERSHIP_CATEGORY && (
            <span className="text-gold-ink">
              {t.payerCount === 0
                ? "No students listed"
                : `${t.payerCount} student${t.payerCount === 1 ? "" : "s"} listed`}
            </span>
          )}
          {t.receiptUrl && (
            <a href={t.receiptUrl} target="_blank" rel="noreferrer noopener" className="text-navy hover:underline">
              Receipt
            </a>
          )}
        </p>
        <div className="mt-2 flex gap-2">
          <Link href={`/dashboard/ledger/${t.id}`} className={cn(buttonStyles.outline, small)}>
            Edit
          </Link>
          <DeleteTransactionButton id={t.id} description={t.description} />
        </div>
      </div>
      <p className="self-start text-right font-mono text-sm font-semibold tabular-nums md:self-baseline">
        <span className="sr-only">{isIn ? "Collected" : "Spent"} </span>
        <span aria-hidden className={isIn ? "text-green" : "text-red"}>
          {isIn ? "+" : "−"}
        </span>
        {formatPeso(t.amountCentavos)}
      </p>
    </li>
  )
}
