# Commands

## Email Parsing

- `npx tsx src/scripts/parse-emails.ts` — Parse emails and extract tasks
- `npx tsx src/scripts/parse-emails.ts --dry-run` — Test filtering without API calls or database writes
- `npx tsx src/scripts/parse-emails.ts --inbox=1` — Parse only inbox 1
- `npx tsx src/scripts/parse-emails.ts --inbox=2` — Parse only inbox 2
- `npx tsx src/scripts/parse-emails.ts --retry-errors` — Reprocess failed extractions
- `npx tsx src/scripts/parse-emails.ts --days=1` — Process only last 24 hours
- `npx tsx src/scripts/email-report.ts` — Show lifetime email processing stats

## Transcript Parsing

- `npx tsx src/scripts/parse-transcripts.ts` — Parse new meeting transcripts from Notion
- `npx tsx src/scripts/parse-transcripts.ts --dry-run` — Preview without processing
- `npx tsx src/scripts/parse-transcripts.ts --retry-errors` — Reprocess failures

## News Import

- `npx tsx src/scripts/import-news.ts` — Import news from Notion
- `npx tsx src/scripts/import-news.ts --dry-run` — Preview without importing
- `npx tsx src/scripts/import-news.ts --days=1` — Import only last 24 hours
