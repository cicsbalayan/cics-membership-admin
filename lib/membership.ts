import { randomBytes } from "node:crypto"
import { z } from "zod"

import { academicYearCode } from "@/lib/academic-year"
import type { Membership } from "@/lib/db/schema"

export const PROGRAMS = ["BSIT"] as const
export const YEAR_LEVELS = [1, 2, 3, 4] as const

/** What a student submits from the app. */
export const applicationInput = z.object({
  fullName: z.string().trim().min(3, "Enter your full name.").max(120),
  srCode: z
    .string()
    .trim()
    .regex(/^\d{2}-\d{5}$/, "Use your SR code, for example 23-12345."),
  yearLevel: z.coerce.number().int().min(1).max(4),
  section: z.string().trim().min(1, "Enter your section.").max(20),
  contactNumber: z
    .string()
    .trim()
    .regex(/^(\+63|0)9\d{9}$/, "Use an 11-digit mobile number, e.g. 09171234567.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
})

export type ApplicationInput = z.infer<typeof applicationInput>

export const reviewNoteInput = z
  .string()
  .trim()
  .min(3, "Add a short reason so the student knows what to fix.")
  .max(500)

/** CICS-2627-0001 */
export function formatMemberNo(academicYear: string, n: number) {
  return `CICS-${academicYearCode(academicYear)}-${String(n).padStart(4, "0")}`
}

/** 12 characters, no look-alikes (0/O, 1/I/L), for the QR on the digital ID. */
export function newVerifyCode() {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
  const bytes = randomBytes(12)
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")
}

export function verifyUrl(code: string) {
  const base = process.env.BETTER_AUTH_URL ?? "http://localhost:3000"
  return `${base.replace(/\/$/, "")}/verify/${code}`
}

/** Shape the app receives. Internal reviewer ids stay on the server. */
export function toClientMembership(m: Membership) {
  return {
    id: m.id,
    fullName: m.fullName,
    srCode: m.srCode,
    program: m.program,
    yearLevel: m.yearLevel,
    section: m.section,
    contactNumber: m.contactNumber,
    academicYear: m.academicYear,
    status: m.status,
    memberNo: m.memberNo,
    reviewNote: m.reviewNote,
    submittedAt: m.submittedAt.toISOString(),
    reviewedAt: m.reviewedAt?.toISOString() ?? null,
    verifyUrl:
      m.status === "approved" && m.verifyCode ? verifyUrl(m.verifyCode) : null,
  }
}
