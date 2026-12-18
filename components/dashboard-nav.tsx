"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { NavIcon, type NavIconName } from "@/components/nav-icons"
import { cn } from "@/lib/utils"

type Item = { href: string; label: string; icon: NavIconName }

const groups: { label: string; items: Item[] }[] = [
  {
    label: "Membership",
    items: [
      { href: "/dashboard", label: "Overview", icon: "overview" },
      { href: "/dashboard/applications", label: "Applications", icon: "applications" },
      { href: "/dashboard/members", label: "Members", icon: "members" },
      { href: "/dashboard/notifications", label: "Notifications", icon: "notifications" },
    ],
  },
  {
    label: "Services",
    items: [
      { href: "/dashboard/services", label: "Services", icon: "services" },
      { href: "/dashboard/print", label: "Print jobs", icon: "print" },
      { href: "/dashboard/faqs", label: "FAQs", icon: "faqs" },
      { href: "/dashboard/website", label: "Website", icon: "website" },
    ],
  },
  {
    label: "Council",
    items: [
      { href: "/dashboard/flags", label: "Feature flags", icon: "flags" },
      { href: "/dashboard/letters", label: "Letters", icon: "letters" },
      { href: "/dashboard/integrations", label: "Integrations", icon: "integrations" },
    ],
  },
]

/** Reads the URL, so render it inside <Suspense> with <NavList /> as fallback. */
export function DashboardNav({ ledgerUrl }: { ledgerUrl?: string | null }) {
  return <NavList pathname={usePathname()} ledgerUrl={ledgerUrl} />
}

/**
 * ledgerUrl: Project C.L.E.A.R's admin, which shares this console's database
 * and accounts. Shown under Council when set.
 */
export function NavList({
  pathname,
  ledgerUrl,
}: {
  pathname: string | null
  ledgerUrl?: string | null
}) {
  return (
    <nav
      aria-label="Admin"
      className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:gap-5 lg:overflow-visible lg:px-3 lg:pb-0"
    >
      {groups.map((group) => (
        <div key={group.label} className="flex gap-1 lg:flex-col lg:gap-0.5">
          <p className="eyebrow hidden px-3 pb-1.5 text-[10.5px] text-faint lg:block">
            {group.label}
          </p>
          {group.items.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : !!pathname?.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex shrink-0 items-center gap-3 rounded-[10px] px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-navy-tint font-semibold text-navy"
                    : "font-medium text-muted hover:bg-ink/[0.04] hover:text-ink"
                )}
              >
                <NavIcon
                  name={item.icon}
                  className={cn("size-[18px] shrink-0", active ? "text-navy" : "text-faint group-hover:text-muted")}
                />
                {item.label}
              </Link>
            )
          })}
          {group.label === "Council" && ledgerUrl && (
            <a
              href={ledgerUrl}
              target="_blank"
              rel="noreferrer"
              title="Project C.L.E.A.R admin: sign in with this console account"
              className="group flex shrink-0 items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-ink/[0.04] hover:text-ink"
            >
              <NavIcon name="ledger" className="size-[18px] shrink-0 text-faint group-hover:text-muted" />
              Ledger
              <NavIcon name="external" className="ml-auto size-3.5 shrink-0 text-faint" />
              <span className="sr-only">(opens Project C.L.E.A.R)</span>
            </a>
          )}
        </div>
      ))}
    </nav>
  )
}
