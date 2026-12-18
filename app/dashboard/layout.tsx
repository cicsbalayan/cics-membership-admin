import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"

import { DashboardNav, NavList } from "@/components/dashboard-nav"
import { SignOutButton } from "@/components/sign-out-button"
import { Skeleton } from "@/components/ui"
import { clearAdminUrl } from "@/lib/clear-payments"
import { flagInfo } from "@/lib/flag-info"
import { getFlags } from "@/lib/flags"
import { getSession } from "@/lib/session"

export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-svh flex-col lg:flex-row">
      <aside className="border-b border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-svh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-4 lg:px-5 lg:pt-6 lg:pb-7">
          <Link href="/dashboard" className="flex items-center gap-3">
            <Image
              src="/brand-icon.png"
              alt=""
              width={40}
              height={40}
              className="size-10 rounded-[11px] shadow-lift"
              priority
            />
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-[-0.01em]">
                CICS Membership
              </span>
              <span className="block text-xs text-muted">Admin console</span>
            </span>
          </Link>
        </div>
        <Suspense fallback={<NavList pathname={null} ledgerUrl={clearAdminUrl()} />}>
          <DashboardNav ledgerUrl={clearAdminUrl()} />
        </Suspense>
        <div className="hidden px-3 pb-4 lg:mt-auto lg:block">
          <Suspense fallback={<Skeleton className="h-16" />}>
            <AdminCard />
          </Suspense>
        </div>
      </aside>
      <main className="flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={null}>
            <SwitchedOff />
          </Suspense>
          {children}
        </div>
      </main>
    </div>
  )
}

/** A reminder on every page while any app switch is off. */
async function SwitchedOff() {
  const flags = await getFlags()
  const off = (Object.keys(flags) as (keyof typeof flags)[]).filter((k) => !flags[k].enabled)
  if (off.length === 0) return null
  const maintenance = off.includes("app")
  return (
    <Link
      href="/dashboard/flags"
      className={
        maintenance
          ? "mb-6 block rounded-xl border border-red/20 bg-red-tint px-4 py-3 text-sm text-red"
          : "mb-6 block rounded-xl border border-amber/20 bg-amber-tint px-4 py-3 text-sm text-amber"
      }
    >
      {maintenance
        ? "The mobile app is in maintenance. Students can't use it until you turn it back on."
        : `Switched off for students: ${off.map((k) => flagInfo[k].label).join(", ")}.`}{" "}
      <span className="font-semibold underline underline-offset-2">Feature flags</span>
    </Link>
  )
}

async function AdminCard() {
  const session = await getSession()
  if (!session) return null
  const initials = session.user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")
  return (
    <div className="border-t border-line pt-4">
      <div className="flex items-center gap-3 px-2">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-navy text-xs font-semibold text-white"
        >
          {initials || "A"}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{session.user.name}</p>
          <p className="truncate text-xs text-muted">{session.user.email}</p>
        </div>
      </div>
      <SignOutButton className="mt-3 w-full" />
    </div>
  )
}
