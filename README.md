# CICS Membership Admin

The CICS Student Council's admin console and the API behind the
[CICS Membership app](https://github.com/cicsbalayan/cics-membership-app).

- **Admin console** (`/dashboard`): review applications, approve or reject them
  with a note, browse active members, export them as CSV, send
  notifications to the app, run member services, flip feature flags, and
  write council letters.
- **Mobile API** (`/api/auth/*`, `/api/v1/*`): sign-up, sign-in, membership
  applications, payment history, the notification inbox, services and the
  app's switches.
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

### The council ledger (Project C.L.E.A.R)

This console is the only place the council ledger is managed: sidebar →
Ledger → Transactions, Events and Activity (`app/dashboard/ledger`,
`lib/ledger/`). Every change is validated on the server (dates inside the
chosen semester and not in the future, whole centavos, https receipt links)
and written to `ledger_audit_log` in the same batch, with before and after
copies.

[Project C.L.E.A.R](https://github.com/cicsbalayan/project-clear)
(https://cics-project-clear.vercel.app) is the public, read-only ledger site.
It reads `ledger_transaction` and `ledger_event` from this database and has
no admin of its own (`/admin` there redirects here). The tables are defined in
`lib/db/ledger-schema.ts` and migrated from here; change a table here first,
migrate, then update the mirror in project-clear's `db/schema.ts`.

C.L.E.A.R caches what it shows. After each change the console calls its
`POST /api/v1/revalidate` with `CLEAR_API_URL` and `CLEAR_API_KEY`
(`lib/ledger/public-sync.ts`), so the public site updates on the next visit;
if that call fails, its cache still expires within the hour.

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
| Study helper (`study`) | the app hides the study helper (Classroom assignments and the AI that answers them) and shows your message |

The server enforces them, so older app builds that don't know about a switch
still get the 503 and show its message. The study helper is the exception: it
runs on students' phones with their own AI and Composio keys and never calls
this server, so only the app enforces that switch. Blocked responses look like
`{ "error": "<message>", "flag": "app" }`. The app reads all of them from
`GET /api/v1/config` (public) on launch, on returning to the foreground and
every two minutes. Like the notification stamp, it's prerendered and cached
(tag `flags`), and flipping a switch refreshes it at once. A missing
`feature_flag` row means the switch is on. Every console page shows a banner
while any switch is off.

## Payment history

Membership fees are recorded in [Project C.L.E.A.R](https://github.com/cicsbalayan/project-clear),
the council's public ledger. When an officer adds a **Membership fees**
collection there, they list the SR codes of the students who paid (one
student, or a whole section pasted from the class list). The app's Profile →
Payment history then shows each student the collections that name their SR
code.

| Endpoint | Auth | Returns |
| --- | --- | --- |
| `GET /api/v1/membership/payments` | student session | `{ srCode, payments, ledgerUrl }` |

The SR code comes from the student's membership, never from the request, so a
student only sees their own payments; a rejected application sees none. This
admin asks C.L.E.A.R's `GET /api/v1/membership-payments` server to server with
`CLEAR_API_URL` and `CLEAR_API_KEY` (C.L.E.A.R's `MEMBERSHIP_API_KEY`). Without
them the endpoint answers 503 and the app says payment history isn't
available yet.

## Letters

`/dashboard/letters` makes printable council letters in the format of the
council's Request for Approval letters (Times New Roman 11 pt, the Word
letter's margins, signature space left blank for signing by hand). Only
console admins, the council officers, can reach it.

- **Start** from a preset (request for approval, request, invitation, excuse,
  blank) or **import** an old Word file or Google Doc from Drive. Gemini sorts
  the imported text into the format word for word.
- **Draft with Gemini** from a short brief. It rewrites the recipient and the
  body in the council's house style; signature blocks stay. Undo puts the
  previous text back.
- **Edit on the page** like the medical certificate system: highlighted text
  is editable, Ctrl+B makes bold, Enter adds a paragraph or line, Backspace on
  an empty one removes it. Changes save on their own. Bold is stored as
  `**markup**`, never HTML.
- **Letterhead and tagline**: every page carries the BatStateU letterhead from
  the CICS capstone deployment report (seal, university lines, contact line,
  rule, "College of Informatics and Computing Sciences"), centred on the page
  with 1 in margins, and the red "Leading Innovations, Transforming Lives,
  Building the Nation" tagline at the foot (Century Gothic bold italic, as in
  the council's Word letters). Text and measurements live in
  `lib/letters/letterhead.ts`; the seal is `public/letterhead/batstateu-seal.png`.
  Chrome and Edge print the tagline through an `@page` margin box; other
  browsers get a fixed footer.
- **Print** prints only the page, at the chosen paper size (Letter, A4, Folio,
  Legal), repeating the letterhead on every page. The editor warns when a
  letter runs past one page; "Approvers side by side" (the default for
  approval letters) saves room. **Save to Google Docs** writes a formatted Doc
  with the letterhead as its header and the tagline as its footer, and updates
  the same Doc on later saves.
- Names carry over: a new letter fills each empty name from the council's
  recent letters by position, e.g. "Adviser, CICS SC".

### Integrations

`/dashboard/integrations` sets up the council's shared accounts the way
Tadone does, without pasting keys by hand:

- **Composio** (Google Drive and Docs): *Sign in with Composio* runs the same
  browser sign-in as `composio login`. On a computer with the Composio CLI
  signed in, *Use this computer's Composio login* reuses it. Then connect
  Google Drive and Google Docs with the council's Google account.
- **Gemini**: *Get a key from Gemini* opens AI Studio and picks the key up as
  soon as it's copied (or pasted). The console checks it with Google and picks
  the newest Flash model. When a model is busy or retired, drafting falls back
  to another Flash or Flash-Lite model.

Keys are sealed with AES-GCM using a key derived from `BETTER_AUTH_SECRET` and
never sent to the browser. Rotating that secret means signing in again.
`GEMINI_API_KEY` (and `GEMINI_MODEL`), `COMPOSIO_API_KEY`
(and `COMPOSIO_PROJECT_ID`, `COMPOSIO_USER_ID`) in the environment work as
fallbacks.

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
