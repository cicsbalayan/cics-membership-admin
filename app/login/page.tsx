import type { Metadata } from "next"
import Image from "next/image"
import { Suspense } from "react"

import { LoginForm } from "@/components/login-form"
import { Skeleton } from "@/components/ui"

export const metadata: Metadata = { title: "Sign in" }

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="hud w-full max-w-sm p-7">
        <div className="flex items-center gap-3">
          <Image
            src="/brand-icon.png"
            alt=""
            width={48}
            height={48}
            className="size-12 rounded-[13px]"
            priority
          />
          <div>
            <p className="readout text-[11px] text-cyan">Admin console</p>
            <h1 className="type-title text-xl">CICS Membership</h1>
          </div>
        </div>
        <p className="mt-5 text-sm text-muted">
          Sign in with a CICS Student Council admin account.
        </p>
        <Suspense fallback={<Skeleton className="mt-6 h-52" />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  )
}
