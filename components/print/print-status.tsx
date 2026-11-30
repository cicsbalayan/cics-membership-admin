import type { PrintJobStatus } from "@/lib/db/print-schema"
import { printStatusLabels } from "@/lib/print-info"
import { cn } from "@/lib/utils"

const tone: Record<PrintJobStatus, string> = {
  sent: "border-cyan/40 bg-cyan/10 text-cyan",
  printing: "border-violet/50 bg-violet/10 text-violet",
  ready: "border-amber/40 bg-amber/10 text-amber",
  claimed: "border-mint/40 bg-mint/10 text-mint",
  declined: "border-rose/40 bg-rose/10 text-rose",
  expired: "border-line-strong text-muted",
}

export function PrintStatus({ status }: { status: PrintJobStatus }) {
  return (
    <span className={cn("readout inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[10px]", tone[status])}>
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
