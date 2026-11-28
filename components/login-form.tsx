"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useState, useTransition } from "react"

import { Button, Field, Input } from "@/components/ui"
import { authClient } from "@/lib/auth-client"

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  const [error, setError] = useState(
    params.get("error") === "not-admin"
      ? "That account isn't an admin. Sign in with a council admin account."
      : ""
  )

  const next = params.get("next")
  const target = next?.startsWith("/dashboard") ? next : "/dashboard"

  return (
    <form
      className="mt-6 flex flex-col gap-4"
      action={(form) =>
        start(async () => {
          setError("")
          const { error } = await authClient.signIn.email({
            email: String(form.get("email")),
            password: String(form.get("password")),
          })
          if (error) {
            setError(error.message ?? "Couldn't sign in. Check your email and password.")
            return
          }
          router.replace(target)
        })
      }
    >
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-rose">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="mt-1">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  )
}
