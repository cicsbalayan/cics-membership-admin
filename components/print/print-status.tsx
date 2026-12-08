import type { PrintJobStatus } from "@/lib/db/print-schema"
import { printStatusLabels } from "@/lib/print-info"
import { cn } from "@/lib/utils"

const tone: Record<PrintJobStatus, string> = {
  sent: "border-navy/40 bg-navy/10 text-navy",
  printing: "border-gold/50 bg-gold-tint text-gold-ink",
  ready: "border-amber/40 bg-amber-tint text-amber",
  claimed: "border-green/40 bg-green-tint text-green",
  declined: "border-red/40 bg-red-tint text-red",
  expired: "border-line-strong text-muted",
}

export function PrintStatus({ status }: { status: PrintJobStatus }) {
  return (
    <span className={cn("eyebrow inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[10px]", tone[status])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {printStatusLabels[status]}
    </span>
  )
}

/** "deleted 3:45 PM" or "kept until 3:45 PM". */
export function fileLifeLabel(expiresAt: Date, available: boolean) {
  const time = expiresAt.toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  })
  return available ? `File kept until ${time}` : `File deleted at ${time}`
}
