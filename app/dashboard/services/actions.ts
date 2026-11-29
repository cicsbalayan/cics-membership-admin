"use server"

import { and, eq } from "drizzle-orm"
import { refresh, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { db } from "@/lib/db"
import { service, serviceRequest } from "@/lib/db/schema"
import { NOTIFICATIONS_TAG, createNotification } from "@/lib/notifications"
import { REQUEST_REPLY_MAX } from "@/lib/service-info"
import { serviceInput, type ServiceInput } from "@/lib/service-input"
import { requireAdmin } from "@/lib/session"

export type ServiceActionState = {
  error?: string
  /** Field name -> message, for the form. */
  fieldErrors?: Record<string, string>
  ok?: boolean
}

const uuid = z.uuid()

/** Creates a service (id null) or updates one. New services open their own page. */
export async function saveService(
  id: string | null,
  input: ServiceInput
): Promise<ServiceActionState> {
  const session = await requireAdmin()
  const parsed = serviceInput.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "")
      // List rows share one error slot, so say which row is wrong.
      const index = field === "pricing" ? issue.path[2] : field === "links" ? issue.path[1] : null
      const row = typeof index === "number" ? `${field === "links" ? "Link" : "Price"} ${index + 1}: ` : ""
      const message = row + issue.message
      if (field && !fieldErrors[field]) fieldErrors[field] = message
    }
    return { error: "Check the highlighted fields.", fieldErrors }
  }
  const v = parsed.data
  const values = { ...v, url: v.kind === "link" ? v.url : null }

  if (id === null) {
    const [row] = await db
      .insert(service)
      .values({ ...values, createdBy: session.user.id })
      .returning({ id: service.id })
    redirect(`/dashboard/services/${row.id}?saved=1`)
  }

  if (!uuid.safeParse(id).success) return { error: "Service not found." }
  const updated = await db
    .update(service)
    .set(values)
    .where(eq(service.id, id))
    .returning({ id: service.id })
  if (updated.length === 0) return { error: "Service not found." }
  refresh()
  return { ok: true }
}

/** Removes a service and every request sent to it. */
export async function deleteService(id: string): Promise<ServiceActionState> {
  await requireAdmin()
  if (!uuid.safeParse(id).success) return { error: "Service not found." }
  await db.delete(service).where(eq(service.id, id))
  redirect("/dashboard/services")
}

const resolveInput = z.object({
  status: z.enum(["done", "declined"]),
  reply: z.string().trim().max(REQUEST_REPLY_MAX, `Keep the reply under ${REQUEST_REPLY_MAX} characters.`),
})

/**
 * Closes an open request and tells the student in the app. The request is
 * saved first, so a failed notification is logged rather than reported.
 */
export async function resolveRequest(
  id: string,
  input: { status: "done" | "declined"; reply: string }
): Promise<ServiceActionState> {
  const session = await requireAdmin()
  if (!uuid.safeParse(id).success) return { error: "Request not found." }
  const parsed = resolveInput.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const { status, reply } = parsed.data
  if (status === "declined" && reply.length < 3) {
    return { error: "Add a short reason so the student knows why." }
  }

  const [row] = await db
    .update(serviceRequest)
    .set({ status, reply: reply || null, resolvedBy: session.user.id, resolvedAt: new Date() })
    .where(and(eq(serviceRequest.id, id), eq(serviceRequest.status, "open")))
    .returning({
      userId: serviceRequest.userId,
      serviceId: serviceRequest.serviceId,
      message: serviceRequest.message,
    })
  if (!row) return { error: "Someone already answered this request." }

  try {
    const s = await db.query.service.findFirst({
      where: eq(service.id, row.serviceId),
      columns: { title: true },
    })
    const quoted = row.message.length > 200 ? `${row.message.slice(0, 200)}…` : row.message
    await createNotification({
      title: `${s?.title ?? "Service"}: request ${status === "done" ? "done" : "declined"}`,
      body: `${reply || "The council marked your request as done."}\n\nYour request: "${quoted}"`,
      kind: "update",
      audience: "direct",
      sentBy: session.user.id,
      recipients: [row.userId],
    })
    updateTag(NOTIFICATIONS_TAG)
  } catch (e) {
    console.error("Couldn't send the request notification", e)
  }

  refresh()
  return { ok: true }
}
