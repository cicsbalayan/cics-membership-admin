/**
 * Adds a starter set of student services as Hidden drafts, skipping any
 * title that already exists. Nothing reaches the app until an admin reviews
 * a draft in /dashboard/services and sets it Live.
 *
 *   npm run services:seed
 *
 * Reads DATABASE_URL from .env.local, which is production. An exported
 * DATABASE_URL wins, so export a Neon branch URL first to try it there.
 */
import { config } from "dotenv"

config({ path: ".env.local" })
config()

import type { ServiceInput } from "../lib/service-input"

const starters: ServiceInput[] = [
  {
    title: "Capstone Overviews",
    summary: "Browse past CICS capstone projects and open each one's Drive folder.",
    details:
      "Each entry links to a capstone's Drive folder with its manuscript and documentation. Use them to see how past teams scoped, wrote and defended their projects. Learn from them; don't copy them. Tell the council if a link doesn't open.",
    icon: "book",
    kind: "info",
    audience: "members",
    status: "hidden",
    // Filled in from the console: one link per capstone.
    links: null,
  },
  {
    title: "Capstone consultation",
    summary: "Get help with your title proposal, manuscript or defense.",
    details:
      "Tell the council your team, your capstone title and what you're stuck on. They'll connect you with an officer or alumnus who can help and reply here with the details.",
    icon: "chat",
    kind: "request",
    audience: "members",
    status: "hidden",
  },
  {
    title: "Peer tutoring",
    summary: "Request a tutor for programming, math or any CICS subject.",
    details:
      "Say the subject, the topic you need help with and when you're free. The council pairs you with a student tutor and replies with the schedule.",
    icon: "spark",
    kind: "request",
    audience: "everyone",
    status: "hidden",
  },
  {
    title: "Reviewers and notes",
    summary: "Reviewers, notes and lab guides shared by CICS students.",
    details:
      "Organized by subject. Share your own reviewers with the council so the next batch can use them.",
    icon: "book",
    kind: "info",
    audience: "members",
    status: "hidden",
    // Filled in from the console: one Drive folder per subject.
    links: null,
  },
  {
    title: "Print discount",
    summary: "₱1 off every page you print.",
    details: "Show your digital ID at the counter before you print. The discount applies to every page.",
    icon: "print",
    kind: "perk",
    audience: "members",
    status: "hidden",
    // Regular prices are placeholders: set the real ones before going live.
    pricing: {
      unit: "page",
      rates: [
        { label: "Black & white", price: 300, discount: 100 },
        { label: "Colored", price: 1000, discount: 100 },
      ],
    },
  },
  {
    title: "Free tools for students",
    summary: "Free software, cloud credits and courses for students.",
    details:
      "Most of these ask for your school email or proof of enrollment when you sign up.",
    icon: "link",
    kind: "info",
    audience: "everyone",
    status: "hidden",
    links: [
      {
        title: "GitHub Student Developer Pack",
        note: "Copilot, domains and developer tools",
        url: "https://education.github.com/pack",
      },
      {
        title: "JetBrains Student Pack",
        note: "IntelliJ IDEA, PyCharm and the other JetBrains IDEs",
        url: "https://www.jetbrains.com/academy/student-pack/",
      },
      {
        title: "Azure for Students",
        note: "Cloud credits, no credit card",
        url: "https://azure.microsoft.com/en-us/free/students",
      },
      {
        title: "Figma for Education",
        note: "Design and prototyping",
        url: "https://www.figma.com/education/",
      },
      {
        title: "Cisco Networking Academy",
        note: "Networking, cybersecurity and IT courses",
        url: "https://www.netacad.com/",
      },
      {
        title: "Microsoft Learn",
        note: "Free courses and certification prep",
        url: "https://learn.microsoft.com/en-us/training/",
      },
    ],
  },
  {
    title: "Certificate request",
    summary: "Request a certificate of membership or of event attendance.",
    details:
      "Say which certificate you need, what it's for (for example a scholarship) and when you need it. The council replies when it's ready to claim.",
    icon: "spark",
    kind: "request",
    audience: "members",
    status: "hidden",
  },
  {
    title: "Academic concerns",
    summary: "Raise a problem with a class, schedule or grade.",
    details:
      "Describe what happened and which subject it's about. Only council officers see your request in the admin console. They review it and bring it to the department when needed.",
    icon: "chat",
    kind: "request",
    audience: "everyone",
    status: "hidden",
  },
  {
    title: "Suggest a service",
    summary: "Tell the council what service you need next.",
    details: "Describe the service and how it would help you or your classmates. The council reads every suggestion.",
    icon: "spark",
    kind: "request",
    audience: "everyone",
    status: "hidden",
  },
]

async function main() {
  const { db } = await import("../lib/db")
  const { service } = await import("../lib/db/schema")
  const { serviceInput } = await import("../lib/service-input")

  const host = new URL(process.env.DATABASE_URL ?? "").host.split(".")[0]
  console.log(`Database: ${host}`)

  const existing = new Set((await db.select({ title: service.title }).from(service)).map((r) => r.title))
  let added = 0
  for (const [position, input] of starters.entries()) {
    if (existing.has(input.title)) {
      console.log(`  skip  ${input.title} (already there)`)
      continue
    }
    const v = serviceInput.parse({ ...input, position })
    await db.insert(service).values({ ...v, url: v.kind === "link" ? v.url : null })
    console.log(`  add   ${input.title}`)
    added++
  }
  console.log(`Added ${added} hidden draft${added === 1 ? "" : "s"}. Review them in /dashboard/services.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
