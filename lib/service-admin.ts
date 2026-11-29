import "server-only"

import { asc, desc, eq, sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { membership, service, serviceRequest, user } from "@/lib/db/schema"

/** Console list: every service with its request counts. */
export async function listServices() {
  return db
    .select({
      id: service.id,
      title: service.title,
      summary: service.summary,
      icon: service.icon,
      kind: service.kind,
      pricing: service.pricing,
      links: service.links,
      audience: service.audience,
      status: service.status,
      position: service.position,
      updatedAt: service.updatedAt,
      openRequests: sql<number>`count(${serviceRequest.id}) filter (where ${serviceRequest.status} = 'open')`.mapWith(Number),
      totalRequests: sql<number>`count(${serviceRequest.id})`.mapWith(Number),
    })
    .from(service)
    .leftJoin(serviceRequest, eq(serviceRequest.serviceId, service.id))
    .groupBy(service.id)
    .orderBy(asc(service.position), asc(service.createdAt))
}

export type ServiceListRow = Awaited<ReturnType<typeof listServices>>[number]

export async function getService(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  return (await db.query.service.findFirst({ where: eq(service.id, id) })) ?? null
}

/** Requests for one service: open ones first, then the newest. */
export async function listRequests(serviceId: string, limit = 200) {
  return db
    .select({
      id: serviceRequest.id,
      message: serviceRequest.message,
      status: serviceRequest.status,
      reply: serviceRequest.reply,
      createdAt: serviceRequest.createdAt,
      resolvedAt: serviceRequest.resolvedAt,
      userId: serviceRequest.userId,
      studentName: user.name,
      studentEmail: user.email,
      srCode: membership.srCode,
      memberNo: membership.memberNo,
      membershipId: membership.id,
    })
    .from(serviceRequest)
    .innerJoin(user, eq(user.id, serviceRequest.userId))
    .leftJoin(membership, eq(membership.userId, serviceRequest.userId))
    .where(eq(serviceRequest.serviceId, serviceId))
    .orderBy(
      sql`case when ${serviceRequest.status} = 'open' then 0 else 1 end`,
      desc(serviceRequest.createdAt)
    )
    .limit(limit)
}

export type RequestRow = Awaited<ReturnType<typeof listRequests>>[number]
