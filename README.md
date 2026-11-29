# CICS Membership Admin

The CICS Student Council's admin console and the API behind the
[CICS Membership app](https://github.com/cicsbalayan/cics-membership-app).

- **Admin console** (`/dashboard`): review applications, approve or reject them
  with a note, browse active members, export them as CSV, and send
  notifications to the app.
- **Mobile API** (`/api/auth/*`, `/api/v1/*`): sign-up, sign-in, membership
  applications and the notification inbox for the app.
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
