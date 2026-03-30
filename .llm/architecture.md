# Dashboard architecture

## Panel system

The dashboard is built from independent panels. Each panel is a self-contained unit that fetches its own data, handles its own loading and error states, and can be rearranged or hidden without affecting other panels.

### Panel directory structure

Each panel lives in `src/components/panels/[panel-name]/`:
- `index.tsx` — Main panel component (server or client as needed)
- `actions.ts` — Server actions for data fetching and mutations
- `types.ts` — TypeScript types for this panel's data
- `[panel-name].test.ts` — Unit tests
- `utils.ts` — Panel-specific helper functions (if needed)

### Core panels (build in this order)

1. **Tasks panel**: Aggregates tasks extracted from emails and meeting transcripts. Supports filtering by client, priority, status, and source. Allows manual task creation and editing.

2. **Calendar/meetings panel**: Shows upcoming meetings and recent meeting summaries. Links to related tasks when available.

3. **News feed panel**: Displays articles scraped by the external scraper. Stored in SQLite with title, source, summary, URL, scraped_at timestamp. Supports filtering by source and date.

4. **Workload overview panel**: Visual summary of task distribution. Charts showing tasks by client, by priority, by status. Uses Recharts.

5. **Quick notes panel**: Freeform text area that persists to SQLite. Supports multiple notes with timestamps.

### Views

The dashboard supports multiple view modes. Each view is a layout configuration that shows the same panels in different arrangements or filters:

- **Default view**: All panels visible in a grid layout
- **Client view**: Filters all panels by a selected client. Tasks, meetings, and workload all scoped to one client.
- **Priority view**: Tasks sorted by priority. Workload panel highlights overdue and high-priority items.
- **Today view**: Everything relevant to today: today's tasks, today's meetings, today's news.

Views are implemented as URL query parameters (`?view=client&client=acme`) so they are shareable and bookmarkable.

## Database schema (SQLite via Drizzle)

### tasks
- id: integer, primary key, autoincrement
- title: text, not null
- description: text
- client: text
- priority: text (high, medium, low)
- status: text (todo, in_progress, done)
- source: text (email_inbox_1, email_inbox_2, meeting, manual)
- source_ref: text (message ID, transcript filename, etc.)
- due_date: text (ISO date)
- created_at: text (ISO datetime)
- updated_at: text (ISO datetime)

### meetings
- id: integer, primary key, autoincrement
- title: text, not null
- date: text (ISO datetime)
- attendees: text (JSON array)
- summary: text
- transcript_path: text
- client: text
- created_at: text (ISO datetime)

### news_items
- id: integer, primary key, autoincrement
- title: text, not null
- source: text
- url: text
- summary: text
- scraped_at: text (ISO datetime)

### notes
- id: integer, primary key, autoincrement
- content: text, not null
- created_at: text (ISO datetime)
- updated_at: text (ISO datetime)

### processed_emails
- id: integer, primary key, autoincrement
- message_id: text, not null, unique (the email's Message-ID header)
- inbox: text, not null (email_inbox_1 or email_inbox_2)
- subject: text
- from_address: text
- result: text, not null (filtered_newsletter, filtered_calendar, filtered_notification, filtered_autoreply, extracted_tasks, no_tasks, extraction_error)
- tasks_created: integer, default 0
- processed_at: text (ISO datetime)

This table is the single source of truth for deduplication. Every email that gets fetched is recorded here regardless of outcome. The script checks this table by message_id before doing any work on an email. An email that was filtered out, produced zero tasks, or failed extraction all get a row, so none of them are reprocessed on the next run.

## Data ingestion

All ingestion scripts live in `src/scripts/`. They run manually or via cron, never from the dashboard UI.

### Email parsing pipeline (src/scripts/parse-emails.ts)

Three-stage pipeline that connects to two IMAP inboxes, filters noise, and uses the Anthropic API to extract structured tasks.

**Stage 1 — Fetch:** Connect via imapflow, pull emails from last 7 days. Track processed emails by message ID in source_ref to avoid duplicates.

**Stage 2 — Filter (local, no API):** Discard emails matching any of these patterns before sending to the API:
- Newsletters/marketing: unsubscribe links, noreply senders, List-Unsubscribe header, newsletter keywords in subject
- Calendar/meeting invites: text/calendar content type, "Accepted:"/"Declined:"/"Tentative:" subjects, VCALENDAR in body
- Automated notifications: senders from jira, github, gitlab, slack, asana, monday, trello, notion, linear
- Auto-replies: "Out of Office" subjects, Auto-Submitted headers

After filtering, classify remaining emails as: direct_request, fyi_with_action, thread_reply, or unclear.

**Stage 3 — Extract (Anthropic API):** Send each surviving email to claude-sonnet-4-20250514 with a system prompt that extracts structured task data: title (imperative verb, max 100 chars), description, client, priority (high/medium/low based on urgency and deadline proximity), due_date (ISO format, inferred from phrases like "by Friday"), and owner.

The extraction follows the same structured approach as meeting transcript analysis: identify actionable items with clear ownership, deadlines, and priority. A single email can produce multiple tasks or zero tasks.

**Flags:**
- `--dry-run`: Run stages 1 and 2 only, print results, no API calls or database writes
- `--inbox=1` or `--inbox=2`: Process only one inbox
- `--days=N`: Limit to last N days instead of default 7

### Meeting transcript parser (src/scripts/parse-transcripts.ts)

Reads transcript files from a local directory. Uses the Anthropic API with the same extraction approach as email parsing but with a meeting-specific system prompt that also extracts: meeting summary, key decisions, and dependencies between action items. Writes to both the meetings table (summary, attendees, client) and the tasks table (action items).

### News importer (src/scripts/import-news.ts)

Reads from the external scraper's output (JSON file or SQLite database) and writes to the news_items table. No API calls needed; this is a straightforward data transfer.

### Email parsing report (src/scripts/email-report.ts)

Prints a summary of the last parsing run: total fetched, filtered out (by category), sent for extraction, tasks created, errors.
