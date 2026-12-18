"use client"

import { useActionState, useState } from "react"
import Link from "next/link"

import { saveTransaction } from "@/app/dashboard/ledger/transaction-actions"
import { FormError } from "@/components/ledger/notice"
import { Field, Panel, buttonStyles, inputStyles as inputClass } from "@/components/ui"
import type { LedgerFormState as FormState } from "@/lib/ledger/form-state"
import { CATEGORIES, KIND_LABEL, KINDS, MEMBERSHIP_CATEGORY, type Kind } from "@/lib/ledger/money"
import { MAX_PAYERS, splitPayers } from "@/lib/ledger/payers"
import type { EventOption } from "@/lib/ledger/queries"
import { cn } from "@/lib/utils"
import {
  TERMS,
  TERM_LABEL,
  TERM_MONTHS,
  academicYearOf,
  ayLabel,
  formatDate,
  termOf,
  termRange,
  type Term,
} from "@/lib/ledger/calendar"

export type TransactionDefaults = {
  id?: string
  year: number
  term: Term
  occurredOn: string
  kind: Kind
  category: string
  description: string
  amount: string
  counterparty: string
  reference: string
  receiptUrl: string
  eventId: string
  /** SR codes, one per line. Membership fees only. */
  payers: string
}

/** Keeps a date inside the chosen semester and never after today. */
function clampDate(date: string, year: number, term: Term, today: string) {
  const { from, to } = termRange(year, term)
  const max = to < today ? to : today
  if (date && date >= from && date <= max) return date
  return max >= from ? max : from
}

export function TransactionForm({
  defaults,
  years,
  today,
  events,
}: {
  defaults: TransactionDefaults
  years: number[]
  today: string
  events: EventOption[]
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveTransaction, {})
  const f = state.fields
  const [year, setYear] = useState(Number(f?.year ?? defaults.year))
  const [term, setTerm] = useState<Term>((f?.term as Term) ?? defaults.term)
  const [date, setDate] = useState(f?.occurredOn ?? defaults.occurredOn)
  const [kind, setKind] = useState<Kind>((f?.kind as Kind) ?? defaults.kind)
  const [category, setCategory] = useState(f?.category ?? defaults.category)
  const [description, setDescription] = useState(f?.description ?? defaults.description)
  const [amount, setAmount] = useState(f?.amount ?? defaults.amount)
  const [counterparty, setCounterparty] = useState(f?.counterparty ?? defaults.counterparty)
  const [reference, setReference] = useState(f?.reference ?? defaults.reference)
  const [receiptUrl, setReceiptUrl] = useState(f?.receiptUrl ?? defaults.receiptUrl)
  const [eventId, setEventId] = useState(f?.eventId ?? defaults.eventId)
  const [payers, setPayers] = useState(f?.payers ?? defaults.payers)
  const payerCount = new Set(splitPayers(payers)).size
  const membershipFee = kind === "collection" && category === MEMBERSHIP_CATEGORY

  // The selected year's events first, then other years, newest first.
  const thisYear = events.filter((e) => e.academicYear === year)
  const otherYears = events.filter((e) => e.academicYear !== year)

  const { from, to } = termRange(year, term)
  const max = to < today ? to : today
  const termStarted = from <= today
  const editing = Boolean(defaults.id)

  function choosePeriod(nextYear: number, nextTerm: Term) {
    setYear(nextYear)
    setTerm(nextTerm)
    setDate((d) => clampDate(d, nextYear, nextTerm, today))
  }

  function chooseKind(next: Kind) {
    setKind(next)
    if (!CATEGORIES[next].includes(category)) setCategory(CATEGORIES[next][0])
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={defaults.id ?? ""} />
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="term" value={term} />
      <input type="hidden" name="kind" value={kind} />

      {state.error && <FormError>{state.error}</FormError>}

      <Panel className="flex flex-col gap-4">
        <h2 className="eyebrow text-[11px] text-muted">When</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Academic year">
            <select
              value={year}
              onChange={(e) => choosePeriod(Number(e.target.value), term)}
              className={inputClass}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {ayLabel(y)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Semester">
            <select
              value={term}
              onChange={(e) => choosePeriod(year, e.target.value as Term)}
              className={inputClass}
            >
              {TERMS.map((t) => (
                <option key={t} value={t}>
                  {TERM_LABEL[t]} ({TERM_MONTHS[t]})
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          label="Date"
          hint={
            termStarted
              ? `Between ${formatDate(from)} and ${formatDate(max)}.`
              : `This semester starts ${formatDate(from, "long")}. Pick a semester that has started.`
          }
        >
          <input
            type="date"
            name="occurredOn"
            required
            min={from}
            max={max}
            value={date}
            disabled={!termStarted}
            onChange={(e) => {
              const next = e.target.value
              setDate(next)
              // Typing a date from another semester moves the pickers along with it.
              if (next.length === 10 && (next < from || next > to)) {
                setYear(academicYearOf(next))
                setTerm(termOf(next))
              }
            }}
            className={inputClass}
          />
        </Field>
      </Panel>

      <Panel className="flex flex-col gap-4">
        <h2 className="eyebrow text-[11px] text-muted">What</h2>
        <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-1 rounded-[12px] border border-line bg-sunken p-1">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => chooseKind(k)}
              className={cn(
                "flex h-10 items-center justify-center gap-2 rounded-[9px] text-sm font-semibold transition-colors",
                kind === k ? "bg-surface text-ink shadow-raised" : "text-muted hover:text-ink"
              )}
            >
              <span aria-hidden className={cn("size-2.5 rounded-full", k === "collection" ? "bg-green" : "bg-red")} />
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount in pesos">
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">
                ₱
              </span>
              <input
                name="amount"
                inputMode="decimal"
                autoComplete="off"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={cn(inputClass, "pl-7 font-mono tabular-nums")}
              />
            </div>
          </Field>
          <Field label="Category">
            <select
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={inputClass}
            >
              {CATEGORIES[kind].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label="Event (optional)"
          hint={
            events.length === 0
              ? "No events yet. Add them under Ledger → Events to group spending by event."
              : "Counts toward the event's total on C.L.E.A.R's public Events tab."
          }
        >
          <select name="eventId" value={eventId} onChange={(e) => setEventId(e.target.value)} className={inputClass}>
            <option value="">No event</option>
            {thisYear.length > 0 && (
              <optgroup label={ayLabel(year)}>
                {thisYear.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({formatDate(e.heldOn)})
                  </option>
                ))}
              </optgroup>
            )}
            {otherYears.length > 0 && (
              <optgroup label="Other academic years">
                {otherYears.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({formatDate(e.heldOn)})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </Field>

        <Field label="Description" hint="What it was for, as students should read it on the public ledger.">
          <input
            name="description"
            required
            maxLength={200}
            placeholder={kind === "expense" ? "Snacks for Git Started orientation" : "Membership fees, BSIT 1A"}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </Field>

        {membershipFee && (
          <Field
            label={`Students who paid (optional)${payerCount ? `: ${payerCount}` : ""}`}
            hint={`SR codes, one per line, or paste a column from the class list (up to ${MAX_PAYERS}). Each student then sees this payment under Payment history in the app. Not shown on the public ledger.`}
          >
            <textarea
              name="payers"
              rows={payerCount > 3 ? 6 : 3}
              autoComplete="off"
              spellCheck={false}
              placeholder={"23-12345\n23-12346"}
              value={payers}
              onChange={(e) => setPayers(e.target.value)}
              className={cn(inputClass, "h-auto py-2 font-mono")}
            />
          </Field>
        )}
      </Panel>

      <Panel className="flex flex-col gap-4">
        <h2 className="eyebrow text-[11px] text-muted">Proof</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={kind === "expense" ? "Paid to (optional)" : "Received from (optional)"}>
            <input
              name="counterparty"
              maxLength={120}
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="OR or reference number (optional)">
            <input
              name="reference"
              maxLength={60}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <Field
          label="Receipt link (optional)"
          hint="A shared link to the scanned receipt, like the Project C.L.E.A.R Google Drive."
        >
          <input
            name="receiptUrl"
            type="url"
            inputMode="url"
            maxLength={500}
            placeholder="https://drive.google.com/…"
            value={receiptUrl}
            onChange={(e) => setReceiptUrl(e.target.value)}
            className={inputClass}
          />
        </Field>
      </Panel>

      <div className="flex gap-3">
        <button type="submit" disabled={pending || !termStarted} className={buttonStyles.primary}>
          {pending ? "Saving…" : editing ? "Save changes" : "Add transaction"}
        </button>
        <Link href={`/dashboard/ledger?year=${year}&term=${term}`} className={buttonStyles.outline}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
