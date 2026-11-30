"use client"

import { Button, Field, Input } from "@/components/ui"
import type { ServiceAudience, ServicePricing } from "@/lib/db/schema"
import { PRICING_LABEL_MAX, PRICING_RATES_MAX, PRICING_UNIT_MAX, peso } from "@/lib/service-info"

/** The form edits pesos as text; the server stores centavos. */
export type PricingDraft = {
  unit: string
  rates: { label: string; price: string; discount: string }[]
}

const newRate = { label: "", price: "", discount: "1" }

export function draftFrom(p: ServicePricing | null): PricingDraft | null {
  if (!p) return null
  const text = (c: number) => String(c / 100)
  return {
    unit: p.unit,
    rates: p.rates.map((r) => ({ label: r.label, price: text(r.price), discount: text(r.discount) })),
  }
}

/** Pesos text to centavos. Blank or junk becomes -1 so the server's message explains it. */
function centavos(text: string, blank: number) {
  const t = text.trim()
  if (t === "") return blank
  const n = Number(t)
  return Number.isFinite(n) ? Math.round(n * 100) : -1
}

export function pricingFrom(d: PricingDraft | null): ServicePricing | null {
  if (!d) return null
  return {
    unit: d.unit,
    rates: d.rates.map((r) => ({
      label: r.label,
      price: centavos(r.price, -1),
      discount: centavos(r.discount, 0),
    })),
  }
}

export function PricingFields({
  value,
  audience,
  error,
  onChange,
}: {
  value: PricingDraft | null
  audience: ServiceAudience
  error?: string
  onChange: (value: PricingDraft | null) => void
}) {
  const who = audience === "members" ? "Members" : "Students"

  if (!value) {
    return (
      <div className="flex flex-col items-start gap-2">
        <span className="readout text-[11px] text-muted">Price list</span>
        <p className="text-sm text-muted">
          Add prices with a discount, e.g. printing at ₱3 a page with ₱1 off for members. The app
          shows the discounted price and a calculator.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            onChange({ unit: "page", rates: [{ ...newRate, label: "Black & white" }] })
          }
        >
          Add a price list
        </Button>
        {error && <span className="text-xs text-rose">{error}</span>}
      </div>
    )
  }

  const unit = value.unit.trim() || "unit"
  const setRate = (i: number, patch: Partial<PricingDraft["rates"][number]>) =>
    onChange({ ...value, rates: value.rates.map((r, j) => (j === i ? { ...r, ...patch } : r)) })

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="readout mb-2 text-[11px] text-muted">Price list</legend>
      <div className="max-w-56">
        <Field label="Priced per">
          <Input
            value={value.unit}
            maxLength={PRICING_UNIT_MAX}
            placeholder="page"
            onChange={(e) => onChange({ ...value, unit: e.target.value })}
          />
        </Field>
      </div>

      <div className="flex flex-col gap-3">
        {value.rates.map((r, i) => {
          const price = centavos(r.price, -1)
          const off = centavos(r.discount, 0)
          const valid = price > 0 && off >= 0 && off <= price
          return (
            <div
              key={i}
              className="grid items-end gap-3 rounded-md border border-line-strong p-3 sm:grid-cols-[1fr_9rem_9rem_auto]"
            >
              <Field label={`Price ${i + 1}`}>
                <Input
                  value={r.label}
                  maxLength={PRICING_LABEL_MAX}
                  placeholder="e.g. Black & white, short"
                  onChange={(e) => setRate(i, { label: e.target.value })}
                />
              </Field>
              <Field label={`Regular ₱ / ${unit}`}>
                <Input
                  inputMode="decimal"
                  value={r.price}
                  placeholder="3"
                  onChange={(e) => setRate(i, { price: e.target.value })}
                />
              </Field>
              <Field label={`Discount ₱ / ${unit}`}>
                <Input
                  inputMode="decimal"
                  value={r.discount}
                  placeholder="1"
                  onChange={(e) => setRate(i, { discount: e.target.value })}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Remove price ${i + 1}`}
                onClick={() =>
                  onChange(
                    value.rates.length === 1
                      ? null
                      : { ...value, rates: value.rates.filter((_, j) => j !== i) }
                  )
                }
              >
                Remove
              </Button>
              <p className="text-xs text-muted sm:col-span-4">
                {valid
                  ? off > 0
                    ? `${who} pay ${peso(price - off)} per ${unit} instead of ${peso(price)}.`
                    : `${peso(price)} per ${unit}, no discount.`
                  : "Enter the regular price and a discount no bigger than it."}
              </p>
            </div>
          )
        })}
      </div>

      {error && <span className="text-xs text-rose">{error}</span>}

      <div className="flex flex-wrap gap-2">
        {value.rates.length < PRICING_RATES_MAX && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onChange({ ...value, rates: [...value.rates, newRate] })}
          >
            Add another price
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={() => onChange(null)}>
          Remove price list
        </Button>
      </div>
    </fieldset>
  )
}
