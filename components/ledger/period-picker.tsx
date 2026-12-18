"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { inputStyles } from "@/components/ui"
import { TERMS, TERM_MONTHS, TERM_SHORT, ayLabel, type Term } from "@/lib/ledger/calendar"
import { cn } from "@/lib/utils"

/** Academic year select plus a semester switch; both live in the URL. */
export function PeriodPicker({
  basePath,
  years,
  year,
  term,
  allowAll = true,
}: {
  basePath: string
  years: number[]
  year: number
  term: Term | "all"
  /** Transactions need a specific semester to add to; events can show the whole year. */
  allowAll?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const href = (y: number, t: Term | "all") => `${basePath}?year=${y}&term=${t}`
  const options: (Term | "all")[] = allowAll ? ["all", ...TERMS] : [...TERMS]

  return (
    <div className="flex flex-wrap items-center gap-3" aria-busy={pending}>
      <label className="flex items-center gap-2">
        <span className="sr-only">Academic year</span>
        <select
          value={year}
          onChange={(e) =>
            startTransition(() => router.push(href(Number(e.target.value), term), { scroll: false }))
          }
          className={cn(inputStyles, "w-auto pr-8 font-medium")}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {ayLabel(y)}
            </option>
          ))}
        </select>
      </label>

      <nav aria-label="Semester" className="flex gap-1 rounded-[12px] border border-line bg-sunken p-1">
        {options.map((t) => {
          const active = t === term
          return (
            <Link
              key={t}
              href={href(year, t)}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center rounded-[9px] px-3 py-1 text-center leading-tight transition-colors",
                active ? "bg-surface text-ink shadow-raised" : "text-muted hover:text-ink"
              )}
            >
              <span className="text-[13px] font-semibold">{t === "all" ? "Whole year" : TERM_SHORT[t]}</span>
              <span className="text-[10.5px] text-faint">{t === "all" ? "Aug – Jul" : TERM_MONTHS[t]}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
