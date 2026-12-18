import "server-only"

/**
 * Project C.L.E.A.R (the public ledger site) caches what it shows. After
 * every ledger change this tells it to drop that cache, so students see the
 * change on their next visit. Uses the same CLEAR_API_URL and CLEAR_API_KEY
 * as payment history (lib/clear-payments.ts).
 *
 * Never throws: the change is already saved, and C.L.E.A.R's cache expires
 * within the hour on its own if this call fails.
 */
export async function refreshPublicLedger() {
  const url = process.env.CLEAR_API_URL?.trim().replace(/\/$/, "")
  const key = process.env.CLEAR_API_KEY?.trim()
  if (!url || !key) return
  try {
    const res = await fetch(`${url}/api/v1/revalidate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) console.error(`C.L.E.A.R revalidate answered ${res.status}`)
  } catch (error) {
    console.error("Couldn't reach C.L.E.A.R to refresh the public ledger", error)
  }
}
