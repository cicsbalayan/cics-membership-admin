import type { Metadata } from "next"
import { Suspense } from "react"

import { ChangePasswordForm } from "@/components/admins/change-password-form"
import { Notice } from "@/components/ledger/notice"
import { PageHeader, Panel, Skeleton } from "@/components/ui"
import { one } from "@/lib/ledger/params"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "My account" }

export default function AccountPage({ searchParams }: PageProps<"/dashboard/account">) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <PageHeader kicker="Council" title="My account" />
      <Suspense fallback={<Skeleton className="h-80" />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Account({ searchParams }: { searchParams: PageProps<"/dashboard/account">["searchParams"] }) {
  const session = await requireAdmin()
  const sp = await searchParams
  return (
    <>
      {one(sp.changed) && <Notice>Password changed. Your other sessions were signed out.</Notice>}
      <Panel className="flex flex-col gap-1">
        <p className="text-sm font-semibold">{session.user.name}</p>
        <p className="text-xs text-muted">{session.user.email}</p>
      </Panel>
      <Panel>
        <h2 className="eyebrow mb-4 text-[11px] text-muted">Change password</h2>
        <ChangePasswordForm />
      </Panel>
    </>
  )
}
