"use client"

import { useState } from "react"

import { QuoteBreakdown } from "@/components/print/quote-breakdown"
import { Field, Panel, Input, inputStyles } from "@/components/ui"
import type { ServicePricing } from "@/lib/db/schema"
import { PRINT_MAX_COPIES, quotePrint } from "@/lib/print-pricing"

type Desk = { id: string; title: string; pricing: ServicePricing | null }

/** For walk-ins: the same pricing the app uses, without a file. */
export function PriceCalculator({ desks }: { desks: Desk[] }) {
  const priced = desks.filter((d) => d.pricing?.rates.length)
  const [deskId, setDeskId] = useState(priced[0]?.id ?? "")
  const [option, setOption] = useState(0)
  const [pages, setPages] = useState(1)
  const [copies, setCopies] = useState(1)
  const [member, setMember] = useState(true)

  const desk = priced.find((d) => d.id === deskId) ?? priced[0]
  if (!desk?.pricing) {
    return (
      <Panel className="text-sm text-muted">
        Add a Print desk service with a price list to use the calculator.
      </Panel>
    )
  }
  const rates = desk.pricing.rates
  const rate = rates[Math.min(option, rates.length - 1)]
  const quote = quotePrint({ rate, pages, copies, member })

  return (
    <Panel className="flex flex-col gap-4">
      <h2 className="eyebrow text-xs text-navy">Walk-in calculator</h2>
      {priced.length > 1 && (
        <Field label="Print desk">
          <select
            className={inputStyles}
            value={desk.id}
            onChange={(e) => {
              setDeskId(e.target.value)
              setOption(0)
            }}
          >
            {priced.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Option">
        <select className={inputStyles} value={option} onChange={(e) => setOption(Number(e.target.value))}>
          {rates.map((r, i) => (
            <option key={r.label} value={i}>
              {r.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`${desk.pricing.unit}s`}>
          <Input
            type="number"
            min={1}
            max={9999}
            value={pages}
            onChange={(e) => setPages(Math.max(1, Math.min(9999, Number(e.target.value) || 1)))}
          />
        </Field>
        <Field label="Copies">
          <Input
            type="number"
            min={1}
            max={PRINT_MAX_COPIES}
            value={copies}
            onChange={(e) => setCopies(Math.max(1, Math.min(PRINT_MAX_COPIES, Number(e.target.value) || 1)))}
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="accent-[var(--navy)]"
          checked={member}
          onChange={(e) => setMember(e.target.checked)}
        />
        Active member (shows a valid digital ID)
      </label>
      <QuoteBreakdown quote={quote} unit={desk.pricing.unit} member={member} />
    </Panel>
  )
}
