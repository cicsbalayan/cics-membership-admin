import { asc, eq } from "drizzle-orm"
import type { Metadata } from "next"
import { Suspense } from "react"

import { AddAdminForm } from "@/components/admins/add-admin-form"
import { RemoveAdminButton } from "@/components/admins/remove-admin-button"
import { Notice } from "@/components/ledger/notice"
import { PageHeader, Panel, Skeleton } from "@/components/ui"
import { db } from "@/lib/db"
import { user } from "@/lib/db/schema"
import { one } from "@/lib/ledger/params"
import { requireAdmin } from "@/lib/session"
import { formatDate } from "@/lib/utils"

export const metadata: Metadata = { title: "Admins" }

export default function AdminsPage({ searchParams }: PageProps<"/dashboard/admins">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <PageHeader kicker="Council" title="Admins" />
        <p className="max-w-3xl text-sm text-muted">
          Admins can review applications, run services and the print desk, send notifications,
          and add, edit and delete entries on the public ledger. Give access only to council
          officers.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <Suspense fallback={<Skeleton className="h-64" />}>
          <AdminList searchParams={searchParams} />
        </Suspense>
        <Panel>
          <h2 className="eyebrow mb-1 text-[11px] text-muted">Add an admin</h2>
          <p className="mb-4 text-xs text-muted">
            Set a temporary password and share it in person or by private message.
          </p>
          <AddAdminForm />
        </Panel>
      </div>
    </div>
  )
}

async function AdminList({ searchParams }: { searchParams: PageProps<"/dashboard/admins">["searchParams"] }) {
  const session = await requireAdmin()
  const sp = await searchParams
  const admins = await db
    .select({ id: user.id, name: user.name, email: user.email, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.role, "admin"))
    .orderBy(asc(user.createdAt))
  const added = one(sp.added)

  return (
    <section className="flex min-w-0 flex-col gap-4">
      {added === "new" && <Notice>Admin added. They can sign in now.</Notice>}
      {added === "existing" && <Notice>Done. They sign in with their existing password.</Notice>}
      {one(sp.removed) && <Notice>Admin removed. They&apos;ve been signed out.</Notice>}
      <ul className="panel divide-y divide-line overflow-hidden">
        {admins.map((a) => {
          const you = a.id === session.user.id
          return (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {a.name}
                  {you && (
                    <span className="ml-2 rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-medium text-muted">
                      You
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-muted">{a.email}</p>
                <p className="text-xs text-faint">Added {formatDate(a.createdAt)}</p>
              </div>
              {!you && <RemoveAdminButton userId={a.id} name={a.name} />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
