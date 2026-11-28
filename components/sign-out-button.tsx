"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { buttonStyles } from "@/components/ui"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await authClient.signOut()
          router.replace("/login")
        })
      }
      className={cn(buttonStyles.outline, "h-8 text-xs", className)}
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  )
}
