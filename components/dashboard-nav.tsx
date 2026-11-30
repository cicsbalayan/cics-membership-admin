"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const items = [
  { href: "/dashboard", label: "Overview", code: "01" },
  { href: "/dashboard/applications", label: "Applications", code: "02" },
  { href: "/dashboard/members", label: "Members", code: "03" },
  { href: "/dashboard/notifications", label: "Notifications", code: "04" },
  { href: "/dashboard/services", label: "Services", code: "05" },
  { href: "/dashboard/print", label: "Print jobs", code: "06" },
  { href: "/dashboard/faqs", label: "FAQs", code: "07" },
  { href: "/dashboard/website", label: "Website", code: "08" },
  { href: "/dashboard/flags", label: "Feature flags", code: "09" },
  { href: "/dashboard/letters", label: "Letters", code: "10" },
  { href: "/dashboard/integrations", label: "Integrations", code: "11" },
] as const

/** Reads the URL, so render it inside <Suspense> with <NavList /> as fallback. */
export function DashboardNav() {
  return <NavList pathname={usePathname()} />
}

export function NavList({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Admin"
      className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:pb-0"
    >
      {items.map((item) => {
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
              "flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-cyan/10 text-text shadow-[inset_2px_0_0_var(--cyan)]"
                : "text-muted hover:bg-white/5 hover:text-text"
            )}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded font-mono text-[11px]",
                active ? "bg-cyan text-[#031018]" : "ring-1 ring-line-strong"
              )}
            >
              {item.code}
            </span>
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
