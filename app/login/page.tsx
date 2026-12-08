import type { Metadata } from "next"
import Image from "next/image"
import { Suspense } from "react"

import { LoginForm } from "@/components/login-form"
import { Skeleton } from "@/components/ui"

export const metadata: Metadata = { title: "Sign in" }

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <Image
          src="/brand-icon.png"
          alt=""
          width={64}
          height={64}
          className="size-16 rounded-[16px] shadow-lift"
          priority
        />
        <p className="mt-6 text-xs font-semibold text-navy">
          CICS Student Council, BatStateU TNEU Balayan
        </p>
        <h1 className="type-title mt-1.5 text-[28px]">Admin console</h1>
        <p className="mt-1.5 text-sm text-muted">
          Sign in with a council admin account to review applications and manage members.
        </p>
        <div className="panel mt-7 p-6">
          <Suspense fallback={<Skeleton className="h-52" />}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  )
}
