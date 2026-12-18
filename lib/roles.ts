import { sql } from "drizzle-orm"

import { user } from "@/lib/db/schema"

/*
 * Roles in the user table. "admin" opens this console, including the
 * ledger. "ledger" marks the account that ran Project C.L.E.A.R's old admin
 * site (admin@gmail.com): it can't sign in anywhere now, and stays only so
 * the ledger history keeps its author. Everyone else is a student.
 */

/** Filters `user` rows down to student accounts. */
export function studentAccounts() {
  return sql`coalesce(${user.role}, 'user') not in ('admin', 'ledger')`
}
