import "server-only"

import { and, asc, count, desc, eq, ne } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/lib/db"
import { service, serviceRequest, type Service, type ServiceRequest } from "@/lib/db/schema"
import { isActiveMember } from "@/lib/notifications"
import {
  REQUEST_MESSAGE_MAX,
  SERVICE_DETAILS_MAX,
  SERVICE_ICONS,
  SERVICE_SUMMARY_MAX,
  SERVICE_TITLE_MAX,
} from "@/lib/service-info"

/** What an admin saves from the console. */
export const serviceInput = z
  .object({
    title: z.string().trim().min(3, "Add a title.").max(SERVICE_TITLE_MAX),
    summary: z.string().trim().min(3, "Add a one-line summary.").max(SERVICE_SUMMARY_MAX),
    details: z.string().trim().max(SERVICE_DETAILS_MAX).default(""),
    icon: z.enum(SERVICE_ICONS),
    kind: z.enum(["info", "link", "request"]),
    url: z.string().trim().max(500).default(""),
    audience: z.enum(["everyone", "members"]),
    status: z.enum(["live", "paused", "hidden"]),
    position: z.coerce.number().int().min(0).max(99).default(0),
  })
  .superRefine((v, ctx) => {
    if (v.kind !== "link") return
    let ok = false
    try {
      ok = ["https:", "http:"].includes(new URL(v.url).protocol)
    } catch {}
    if (!ok) {
      ctx.addIssue({ code: "custom", path: ["url"], message: "Add the full link, starting with https://." })
    }
  })

export type ServiceInput = z.input<typeof serviceInput>

/** Most open requests one student may have per service at a time. */
export const OPEN_REQUEST_LIMIT = 3

export const requestInput = z.object({
  message: z
    .string()
    .trim()
    .min(5, "Tell the council what you need.")
    .max(REQUEST_MESSAGE_MAX),
})

/* ------------------------------------------------------------------ */
/* Mobile app                                                          */
/* ------------------------------------------------------------------ */

/**
 * Shape the app receives. Members-only services stay listed for everyone
 * (so students know what membership unlocks) but their details and links
 * only go to active members.
 */
function toClientService(s: Service, member: boolean) {
  const locked = s.audience === "members" && !member
  const live = s.status === "live"
  return {
    id: s.id,
    title: s.title,
    summary: s.summary,
    icon: s.icon,
    kind: s.kind,
    audience: s.audience,
    status: live ? ("live" as const) : ("paused" as const),
    locked,
    details: locked ? null : s.details,
    url: !locked && live && s.kind === "link" ? s.url : null,
  }
}

export type ClientService = ReturnType<typeof toClientService>

function toClientRequest(r: ServiceRequest) {
  return {
    id: r.id,
    message: r.message,
    status: r.status,
    reply: r.reply,
    createdAt: r.createdAt.toISOString(),
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
  }
}

export type ClientServiceRequest = ReturnType<typeof toClientRequest>

/** Every service in the app (live and paused), in the council's order. */
export async function servicesFor(userId: string) {
  const [member, rows] = await Promise.all([
    isActiveMember(userId),
    db
      .select()
      .from(service)
      .where(ne(service.status, "hidden"))
      .orderBy(asc(service.position), asc(service.createdAt)),
  ])
  return { member, services: rows.map((s) => toClientService(s, member)) }
}

/** One service with the student's own requests, or null if it isn't in the app. */
export async function serviceFor(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null
  const [member, row] = await Promise.all([
    isActiveMember(userId),
    db.query.service.findFirst({ where: and(eq(service.id, id), ne(service.status, "hidden")) }),
  ])
  if (!row) return null
  const client = toClientService(row, member)
  const requests =
    row.kind === "request" && !client.locked
      ? await db
          .select()
          .from(serviceRequest)
          .where(and(eq(serviceRequest.serviceId, id), eq(serviceRequest.userId, userId)))
          .orderBy(desc(serviceRequest.createdAt))
          .limit(20)
      : []
  return { member, service: client, requests: requests.map(toClientRequest) }
}

type CreateResult =
  | { ok: true; request: ClientServiceRequest }
  | { ok: false; status: number; error: string }

/** A student sends a request to a "request" service. */
export async function createRequest(
  userId: string,
  id: string,
  message: string
): Promise<CreateResult> {
  const found = await serviceFor(userId, id)
  if (!found) return { ok: false, status: 404, error: "That service isn't available." }
  const s = found.service
  if (s.kind !== "request") {
    return { ok: false, status: 400, error: "This service doesn't take requests." }
  }
  if (s.locked) {
    return { ok: false, status: 403, error: "This service is for active CICS members only." }
  }
  if (s.status !== "live") {
    return { ok: false, status: 409, error: "The council paused this service for now." }
  }

  const [{ open }] = await db
    .select({ open: count() })
    .from(serviceRequest)
    .where(
      and(
        eq(serviceRequest.serviceId, id),
        eq(serviceRequest.userId, userId),
        eq(serviceRequest.status, "open")
      )
    )
  if (open >= OPEN_REQUEST_LIMIT) {
    return {
      ok: false,
      status: 429,
      error: `You already have ${OPEN_REQUEST_LIMIT} open requests here. Wait for the council to answer them.`,
    }
  }

  const [row] = await db
    .insert(serviceRequest)
    .values({ serviceId: id, userId, message })
    .returning()
  return { ok: true, request: toClientRequest(row) }
}
