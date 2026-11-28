import type { ComponentProps, ReactNode } from "react"

import type { MembershipStatus } from "@/lib/db/schema"
import { cn } from "@/lib/utils"

const buttonBase =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-cyan/60 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4"

export const buttonStyles = {
  primary: cn(
    buttonBase,
    "bg-cobalt text-white shadow-[0_0_0_1px_var(--cobalt),0_10px_30px_-10px_var(--cobalt)] hover:brightness-115"
  ),
  outline: cn(
    buttonBase,
    "border border-line-strong bg-room/40 text-text hover:border-cyan/60 hover:text-cyan"
  ),
  approve: cn(
    buttonBase,
    "bg-mint text-[#03140c] shadow-[0_10px_30px_-12px_var(--mint)] hover:brightness-110"
  ),
  danger: cn(
    buttonBase,
    "border border-rose/50 bg-rose/10 text-rose hover:bg-rose/20"
  ),
  ghost: cn(buttonBase, "text-muted hover:bg-white/5 hover:text-text"),
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof buttonStyles }) {
  return <button className={cn(buttonStyles[variant], className)} {...props} />
}

export function Hud({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return <section className={cn("hud p-5 sm:p-6", className)}>{children}</section>
}

export function Readout({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <p className={cn("readout text-xs text-muted", className)}>{children}</p>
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
        <p className="readout flex items-center gap-3 text-xs text-cyan">
          <span aria-hidden className="h-px w-8 bg-cyan" />
          {kicker}
        </p>
        <h1 className="type-title mt-3 text-3xl sm:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  )
}

const statusStyles: Record<MembershipStatus, string> = {
  pending: "border-amber/40 bg-amber/10 text-amber",
  approved: "border-mint/40 bg-mint/10 text-mint",
  rejected: "border-rose/40 bg-rose/10 text-rose",
}

export function StatusBadge({ status }: { status: MembershipStatus }) {
  return (
    <span
      className={cn(
        "readout inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px]",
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
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="readout text-[11px] text-muted">{label}</span>
      {children}
    </label>
  )
}

export const inputStyles =
  "h-10 w-full rounded-md border border-line-strong bg-room/60 px-3 text-sm text-text placeholder:text-muted/60 outline-none transition-colors focus:border-cyan/70 focus:ring-2 focus:ring-cyan/20"

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputStyles, className)} {...props} />
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse rounded-md bg-white/[0.06]", className)}
    />
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong px-6 py-12 text-center text-sm text-muted">
      {children}
    </div>
  )
}
