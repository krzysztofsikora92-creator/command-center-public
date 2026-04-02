# Command Center

A personal productivity dashboard that automatically extracts tasks from your emails and meeting transcripts, syncs your calendar, and gives you an AI-generated daily briefing — all in one place.

![Dashboard screenshot](docs/dashboard-demo.png)

## What it does

- **Task extraction** — connects to your email inboxes (Gmail/IMAP) and pulls actionable tasks using AI, with client tagging, priority scoring, and duplicate detection
- **Meeting transcripts** — reads Zoom transcripts from Notion, extracts tasks assigned to you (skips tasks assigned to others), and saves a meeting summary
- **Daily briefing** — generates a personalised morning summary of what needs attention today
- **Calendar sync** — reads Google Calendar ICS feeds and shows today's schedule with live "now" highlighting
- **Weekly review** — a dedicated page with completed tasks, carried-over items, and next-week preview
- **Client profiles** — key contacts and current focus per client, editable inline
- **Workload overview** — priority/status breakdown charts per client

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Server Components)
- [Drizzle ORM](https://orm.drizzle.team) + SQLite (via `better-sqlite3`)
- [Anthropic Claude API](https://anthropic.com) for task extraction and daily briefing
- [Tailwind CSS](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com)

## Prerequisites

- Node.js 20+
- Gmail accounts with IMAP enabled (or any IMAP-compatible inbox)
- Anthropic API key
- (Optional) Notion workspace with Zoom transcripts for meeting extraction
- (Optional) Google Calendar secret ICS URL(s)

## Setup

### 1. Clone and install

```bash
git clone https://github.com/krzysztofsikora92-creator/command-center.git
cd command-center
npm install
```

### 2. Configure environment variables

Copy the example and fill in your values:

```bash
cp .env.example .env
```

```env
# Required
ANTHROPIC_API_KEY=sk-ant-...

# Email inbox(es) — supports up to 2
EMAIL_1_HOST=imap.gmail.com
EMAIL_1_PORT=993
EMAIL_1_USER=you@gmail.com
EMAIL_1_PASSWORD=your-app-password   # Gmail: use an App Password

EMAIL_2_HOST=imap.gmail.com
EMAIL_2_PORT=993
EMAIL_2_USER=you@work.com
EMAIL_2_PASSWORD=your-app-password

# Optional: Notion (for meeting transcript extraction)
NOTION_API_KEY=ntn_...

# Optional: Google Calendar ICS feeds
CALENDAR_ICS_URL_1=https://calendar.google.com/calendar/ical/.../basic.ics
CALENDAR_ICS_URL_2=https://calendar.google.com/calendar/ical/.../basic.ics
```

> For Gmail, generate an App Password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) (requires 2FA enabled).
> For Google Calendar ICS URLs: open calendar.google.com → Settings → click your calendar → scroll to "Secret address in iCal format".

### 3. Set up the database

```bash
npm run db:migrate
```

### 4. Seed your client profiles (optional)

Edit `src/scripts/seed-client-profiles.ts` with your own clients and contacts, then run:

```bash
npx tsx src/scripts/seed-client-profiles.ts
```

### 5. Run the dashboard

```bash
npm run dev
```

Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard).

### 6. Fetch your first data

```bash
# Pull tasks from emails
npx tsx src/scripts/parse-emails.ts

# Pull tasks from Notion meeting transcripts (if configured)
npx tsx src/scripts/parse-transcripts.ts
```

Run these on a schedule (e.g. cron) to keep the dashboard up to date. A daily cron at 8am works well:

```
0 8 * * * cd /path/to/command-center && npx tsx src/scripts/parse-emails.ts
```

## Customising for your context

The AI task extraction uses a detailed system prompt in `src/scripts/transcript/llm-extract.ts` and `src/scripts/email/llm-extract.ts`. Edit the **CLIENT MAPPING RULES** section to add your own clients, team members, and topic keywords — this significantly improves accuracy.

## Project structure

```
src/
  app/dashboard/          # Next.js pages
  components/panels/      # Tasks, Meetings, News, Workload, Client profiles
  scripts/
    parse-emails.ts       # Email → tasks pipeline
    parse-transcripts.ts  # Notion transcripts → tasks pipeline
    calendar/             # ICS feed sync
    email/                # IMAP fetch, filter, dedup, LLM extract
    transcript/           # Notion fetch, LLM extract
  db/
    schema.ts             # Drizzle schema
```
