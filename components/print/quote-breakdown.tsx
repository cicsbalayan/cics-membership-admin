import type { PrintQuote } from "@/lib/print-pricing"
import { peso } from "@/lib/service-info"
import { cn } from "@/lib/utils"

/** How a print total adds up, e.g. 12 pages × 2 copies × ₱3 − member discount. */
export function QuoteBreakdown({
  quote,
  unit = "page",
  member,
  className,
}: {
  quote: PrintQuote
  unit?: string
  member: boolean
  className?: string
}) {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
  return (
    <dl className={cn("flex flex-col gap-1.5 text-sm", className)}>
      <Line label={`${plural(quote.pages, unit)} × ${quote.copies} ${quote.copies === 1 ? "copy" : "copies"}`}>
        {plural(quote.printed, unit)}
      </Line>
      <Line label={`${peso(quote.unitPrice)} / ${unit}`}>{peso(quote.subtotal)}</Line>
      {quote.discount > 0 ? (
        <Line label={`Member discount, ${peso(quote.unitDiscount)} off / ${unit}`} tone="text-green">
          −{peso(quote.discount)}
        </Line>
      ) : (
        !member && <p className="text-xs text-muted">Not an active member, so no discount.</p>
      )}
      <div className="mt-1 flex items-baseline justify-between border-t border-line pt-2">
        <dt className="eyebrow text-[11px] text-muted">Total to pay</dt>
        <dd className="font-mono text-2xl font-semibold tabular-nums">{peso(quote.total)}</dd>
      </div>
    </dl>
  )
}

function Line({ label, tone, children }: { label: string; tone?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={cn("font-mono tabular-nums", tone)}>{children}</dd>
    </div>
  )
}
