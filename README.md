# CICS Membership Admin

The CICS Student Council's admin console and the API behind the
[CICS Membership app](https://github.com/cicsbalayan/cics-membership-app).

- **Admin console** (`/dashboard`): review applications, approve or reject them
  with a note, browse active members, export them as CSV, send
  notifications to the app, run member services, and flip feature flags.
- **Mobile API** (`/api/auth/*`, `/api/v1/*`): sign-up, sign-in, membership
  applications, the notification inbox, services and the app's switches.
- **Member verification** (`/verify/<code>`): the page a digital ID's QR code
  opens. Public, read-only, shows whether the member is active.

Stack: Next.js 16 (App Router, Cache Components), Better Auth (email and
password, admin roles, Expo support), Drizzle ORM, Neon Postgres.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate           # create the tables in Neon
ADMIN_EMAIL=you@g.batstate-u.edu.ph ADMIN_PASSWORD='...' ADMIN_NAME='Your Name' \
  npm run admin:create       # first council admin
npm run dev
```

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection string (`neonctl connection-string --pooled`) |
| `BETTER_AUTH_SECRET` | Random secret, e.g. `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Public URL of this app. The mobile app calls it and member QR codes link to it |
| `ALLOWED_EMAIL_DOMAIN` | Students must sign up with this domain (`g.batstate-u.edu.ph`). Empty allows any |

## Database

The schema is in `lib/db/schema.ts`. After changing it:

```bash
npm run db:generate   # writes a migration to drizzle/
npm run db:migrate    # applies it to DATABASE_URL
```

A membership goes `pending` → `approved` or `rejected`. Approving assigns a
member number (`CICS-2627-0001`) and a QR verify code. A rejected application
can be fixed and resubmitted from the app; an approved one can be revoked.

## Notifications

`/dashboard/notifications` sends an announcement or update to **everyone**
with an account, to **active members**, or to **specific students** (search by
name, SR code, email or member number). An application's page has a **Notify
student** button that opens the form with that student picked. Students also
get an automatic notification when their application is approved, rejected or
revoked. Deleting a sent notification removes it from every inbox.

"Everyone" and "Active members" are worked out when the app reads its inbox,
so students who join later still see them. The app has no push service; it
polls:

| Endpoint | Auth | What it returns |
| --- | --- | --- |
| `GET /api/v1/notifications` | student session | newest 50 notifications and the unread count |
| `POST /api/v1/notifications/read` | student session | marks `{ ids }` or `{ all: true }` read |
| `GET /api/v1/notifications/stamp` | public | `{ latest }`, time of the newest notification |

The stamp is prerendered and cached (tag `notifications`, refreshed when one is
sent or deleted, at most hourly otherwise), so the phones' background checks
don't wake the Neon database. They only fetch their inbox when it changes.

## Services

`/dashboard/services` manages what students see on the app's Services tab.
Each service is one of four types:

- **Perk**: a benefit students claim with their digital ID, e.g. ₱1 off
  printing. The app lists perks on the ID tab, under the card.
- **Info**: details and resources, e.g. Capstone Overviews.
- **Link**: opens a page, e.g. a Google Drive folder or a form.
- **Request desk**: students send the council a request. Answer it from the
  service's page with **Mark done** or **Decline** (a reason is required),
  and the reply reaches the student's inbox as a personal notification.

A service is for **active members only** or **every student**. Members-only
services stay listed for everyone, so students see what membership unlocks,
but the API leaves out their details and link, and refuses requests, unless
the student's membership is approved. Status **Live** is usable, **Paused**
is listed but switched off, and **Hidden** keeps it out of the app (drafts).
A student can have at most 3 open requests per service.

Any service can also carry:

- **A list of links**, e.g. Capstone Overviews with one entry per capstone
  (title, a note such as "BSIT 2025 · Team Lumen", and its Drive folder).
  The app adds a search box once a list has 8 or more. Like a single link,
  the list only goes to students allowed to use a live service; others just
  see how many links there are.
- **A price list with a discount**, e.g. printing at ₱3 a page with ₱1 off.
  Prices are stored in centavos. The discount is for whoever may use the
  service, and the price list is sent even when the service is locked, so
  non-members see what membership would save them. The app shows the
  discounted prices and a calculator, and members claim the discount by
  showing their digital ID.

`npm run services:seed` adds a starter set as Hidden drafts (Capstone
Overviews, capstone consultation, peer tutoring, reviewers, print discount,
free tools for students, certificate requests, academic concerns and a
"Suggest a service" desk) and skips titles that already exist. It writes to
the `DATABASE_URL` in `.env.local` unless one is exported. Add the Drive links
and real prices from the console, then set each one Live.

| Endpoint | Auth | What it does |
| --- | --- | --- |
| `GET /api/v1/services` | student session | `{ member, services }`, live and paused services in order |
| `GET /api/v1/services/<id>` | student session | one service and the student's own requests |
| `POST /api/v1/services/<id>/requests` | student session | sends `{ message }` to a request desk |

## Feature flags

`/dashboard/flags` has switches for the app, each with a message students see
while it's off:

| Switch | Off means |
| --- | --- |
| Mobile app (`app`) | maintenance: the app shows your message, and every `/api/v1` endpoint and sign-up answer 503 |
| New accounts (`signUps`) | sign-up is refused; existing accounts still sign in |
| Membership applications (`applications`) | students can't submit or resubmit; the review queue is kept |
| Services (`services`) | the Services tab is paused and service endpoints answer 503 |

The server enforces them, so older app builds that don't know about a switch
still get the 503 and show its message. Blocked responses look like
`{ "error": "<message>", "flag": "app" }`. The app reads all of them from
`GET /api/v1/config` (public) on launch, on returning to the foreground and
every two minutes. Like the notification stamp, it's prerendered and cached
(tag `flags`), and flipping a switch refreshes it at once. A missing
`feature_flag` row means the switch is on. Every console page shows a banner
while any switch is off.

## Deploy

Production: https://cics-membership-admin.vercel.app (Vercel project
`cics-membership-admin`). Deploys go through the Vercel CLI:

```bash
vercel link --project cics-membership-admin   # once per machine
vercel deploy --prod
```

The four variables above are set on the project's Production environment, with
`BETTER_AUTH_URL` set to the production URL. `vercel.json` pins functions to
`sin1` (Singapore), next to the Neon database in `aws-ap-southeast-1`. The app
repo's `API_URL` variable must point at the same URL.
