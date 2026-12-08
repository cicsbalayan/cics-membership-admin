import type {
  ServiceAudience,
  ServiceKind,
  ServiceLink,
  ServicePricing,
  ServiceRequestStatus,
  ServiceStatus,
} from "@/lib/db/schema"
import { discountLabel, kindLabels, requestStatusLabels, statusLabels } from "@/lib/service-info"
import { cn } from "@/lib/utils"

const statusTone: Record<ServiceStatus, string> = {
  live: "border-green/40 bg-green-tint text-green",
  paused: "border-amber/40 bg-amber-tint text-amber",
  hidden: "border-line-strong text-muted",
}

const requestTone: Record<ServiceRequestStatus, string> = {
  open: "border-navy/40 bg-navy/10 text-navy",
  done: "border-green/40 bg-green-tint text-green",
  declined: "border-red/40 bg-red-tint text-red",
}

const chip = "eyebrow inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[10px]"

export function ServiceBadges({
  status,
  audience,
  kind,
  pricing = null,
  links = null,
}: {
  status: ServiceStatus
  audience: ServiceAudience
  kind: ServiceKind
  pricing?: ServicePricing | null
  links?: ServiceLink[] | null
}) {
  const discount = discountLabel(pricing)
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <StatusChip status={status} />
      <span
        className={cn(
          chip,
          audience === "members" ? "border-gold/50 bg-gold-tint text-gold-ink" : "border-line-strong text-muted"
        )}
      >
        {audience === "members" ? "Members only" : "Everyone"}
      </span>
      <span className={cn(chip, "border-line-strong text-muted")}>{kindLabels[kind]}</span>
      {!!links?.length && (
        <span className={cn(chip, "border-navy/40 bg-navy/10 text-navy")}>
          {links.length} {links.length === 1 ? "link" : "links"}
        </span>
      )}
      {discount && <span className={cn(chip, "border-green/40 bg-green-tint text-green")}>{discount}</span>}
    </span>
  )
}

/** Live / Paused / Hidden with its colour; `label` renames it, e.g. "Coming soon" on the website. */
export function StatusChip({ status, label }: { status: ServiceStatus; label?: string }) {
  return (
    <span className={cn(chip, statusTone[status])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label ?? statusLabels[status]}
    </span>
  )
}

export function RequestBadge({ status }: { status: ServiceRequestStatus }) {
  return <span className={cn(chip, requestTone[status])}>{requestStatusLabels[status]}</span>
}
