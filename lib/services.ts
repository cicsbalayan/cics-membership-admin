import "server-only"

import { and, asc, count, desc, eq, ne } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/lib/db"
import { service, serviceRequest, type Service, type ServiceRequest } from "@/lib/db/schema"
import { isActiveMember } from "@/lib/notifications"
import { printJobsFor } from "@/lib/print-jobs"

/** Most open requests one student may have per service at a time. */
export const OPEN_REQUEST_LIMIT = 3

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
    /** Sent even when locked: the member price is what sells membership. */
    pricing: s.pricing ?? null,
    /** Locked students only learn how many links there are. */
    links: !locked && live ? (s.links ?? null) : null,
    linkCount: s.links?.length ?? 0,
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

/** One service with the student's own requests or print jobs, or null if it isn't in the app. */
export async function serviceFor(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null
  const [member, row] = await Promise.all([
    isActiveMember(userId),
    db.query.service.findFirst({ where: and(eq(service.id, id), ne(service.status, "hidden")) }),
  ])
  if (!row) return null
  const client = toClientService(row, member)
  const [requests, printJobs] = await Promise.all([
    row.kind === "request" && !client.locked
      ? db
          .select()
          .from(serviceRequest)
          .where(and(eq(serviceRequest.serviceId, id), eq(serviceRequest.userId, userId)))
          .orderBy(desc(serviceRequest.createdAt))
          .limit(20)
      : [],
    row.kind === "print" && !client.locked ? printJobsFor(userId, id) : [],
  ])
  return { member, service: client, requests: requests.map(toClientRequest), printJobs }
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
