import type { ComponentProps, ReactNode } from "react"

import type { MembershipStatus } from "@/lib/db/schema"
import { cn } from "@/lib/utils"

const buttonBase =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold transition outline-none focus-visible:ring-[3px] focus-visible:ring-navy/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4"

/** Pressable keys, like the app's buttons: navy primary, white secondary. */
export const buttonStyles = {
  primary: cn(
    buttonBase,
    "bg-navy text-white shadow-key hover:bg-navy-hi active:bg-navy-lo active:shadow-key-pressed"
  ),
  outline: cn(
    buttonBase,
    "border border-line-strong bg-surface text-ink shadow-raised hover:bg-sunken active:shadow-raised-pressed"
  ),
  approve: cn(
    buttonBase,
    "bg-green text-white shadow-key-green hover:brightness-110 active:shadow-key-pressed"
  ),
  danger: cn(
    buttonBase,
    "border border-red/25 bg-red-tint text-red hover:border-red/45 active:shadow-raised-pressed"
  ),
  ghost: cn(buttonBase, "text-muted hover:bg-ink/5 hover:text-ink"),
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof buttonStyles }) {
  return <button className={cn(buttonStyles[variant], className)} {...props} />
}

/** A white surface resting on the canvas. */
export function Panel({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return <section className={cn("panel p-5 sm:p-6", className)}>{children}</section>
}

export function Eyebrow({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <p className={cn("eyebrow text-[11px] text-muted", className)}>{children}</p>
  )
}

export function PageHeader({
  kicker,
  title,
  children,
}: {
  kicker: string
  title: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow flex items-center gap-2 text-[11px] text-muted">
          <span aria-hidden className="h-[3px] w-5 rounded-full bg-gold" />
          {kicker}
        </p>
        <h1 className="type-title mt-2 text-[28px] sm:text-[32px]">{title}</h1>
      </div>
      {children}
    </div>
  )
}

const statusStyles: Record<MembershipStatus, string> = {
  pending: "border-amber/20 bg-amber-tint text-amber",
  approved: "border-green/20 bg-green-tint text-green",
  rejected: "border-red/20 bg-red-tint text-red",
}

export function StatusBadge({ status }: { status: MembershipStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize",
        statusStyles[status]
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  /** A line of help under the control. */
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

/** Inputs are pressed into the page, and lift to white while focused. */
export const inputStyles =
  "h-10 w-full rounded-[10px] border border-line-strong bg-sunken px-3 text-sm text-ink shadow-well placeholder:text-faint outline-none transition focus:border-navy/45 focus:bg-surface focus:shadow-focus"

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputStyles, className)} {...props} />
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse rounded-[14px] bg-ink/[0.06]", className)}
    />
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong bg-sunken px-6 py-12 text-center text-sm text-muted">
      {children}
    </div>
  )
}
