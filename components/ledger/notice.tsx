import type { ReactNode } from "react"

/** A green "saved" line at the top of a ledger page. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-xl border border-green/20 bg-green-tint px-4 py-3 text-sm text-green">
      {children}
    </p>
  )
}

/** A red form error. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-red/20 bg-red-tint px-4 py-3 text-sm text-red">
      {children}
    </p>
  )
}
