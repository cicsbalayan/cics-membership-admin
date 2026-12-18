import { sql } from "drizzle-orm"

import { user } from "@/lib/db/schema"

/*
 * Roles in the shared user table. "admin" opens this console (and Project
 * C.L.E.A.R's admin). "ledger" is a C.L.E.A.R-only officer: it manages the
 * public ledger but can't open this console. Everyone else is a student.
 */

/** Filters `user` rows down to student accounts. */
export function studentAccounts() {
  return sql`coalesce(${user.role}, 'user') not in ('admin', 'ledger')`
}
