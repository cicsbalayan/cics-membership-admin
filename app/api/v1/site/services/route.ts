import { getSiteServices } from "@/lib/site-services"

/**
 * GET -> { services: [{ id, title, description, icon, href }] }, the
 * "Student services" list on the CICS website. `href` is null for services
 * listed as Coming soon.
 *
 * Public and served from the cache like /api/v1/config; saving a service on
 * the Website services page refreshes it right away.
 */
export async function GET() {
  return Response.json(
    { services: await getSiteServices() },
    { headers: { "Access-Control-Allow-Origin": "*" } }
  )
}
