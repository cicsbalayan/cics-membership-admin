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
    label: "Ledger",
    items: [
      { href: "/dashboard/ledger", label: "Transactions", icon: "ledger" },
      { href: "/dashboard/ledger/events", label: "Events", icon: "events" },
      { href: "/dashboard/ledger/activity", label: "Activity", icon: "activity" },
    ],
  },
  {
    label: "Council",
    items: [
      { href: "/dashboard/flags", label: "Feature flags", icon: "flags" },
      { href: "/dashboard/letters", label: "Letters", icon: "letters" },
      { href: "/dashboard/integrations", label: "Integrations", icon: "integrations" },
      { href: "/dashboard/admins", label: "Admins", icon: "admins" },
      { href: "/dashboard/account", label: "My account", icon: "account" },
    ],
  },
]

/** Reads the URL, so render it inside <Suspense> with <NavList /> as fallback. */
export function DashboardNav() {
  return <NavList pathname={usePathname()} />
}

const allHrefs = groups.flatMap((g) => g.items.map((i) => i.href))

/** The item for a path: the longest href it sits under, so /dashboard/ledger/events isn't also Transactions. */
function activeHref(pathname: string | null) {
  if (!pathname) return null
  if (pathname === "/dashboard") return "/dashboard"
  return (
    allHrefs
      .filter((h) => h !== "/dashboard" && (pathname === h || pathname.startsWith(`${h}/`)))
      .sort((a, b) => b.length - a.length)[0] ?? null
  )
}

export function NavList({ pathname }: { pathname: string | null }) {
  const current = activeHref(pathname)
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
            const active = item.href === current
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
        </div>
      ))}
    </nav>
  )
}
