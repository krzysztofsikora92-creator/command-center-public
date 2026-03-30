import dotenv from "dotenv";
dotenv.config({ override: true });
import { Client } from "@notionhq/client";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { newsItems, systemStatus } from "../db/schema";
import { deduplicateNewsItems } from "./news/dedup";
import type { FetchedNewsItem } from "./news/types";
import path from "path";

// ── CLI flags ──

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const DAYS_FLAG = args.find((a) => a.startsWith("--days="));
const DAYS_BACK = DAYS_FLAG ? Number(DAYS_FLAG.split("=")[1]) : 7;

const DATA_SOURCE_ID = "b0265eb1-56b9-4ce0-85d9-0395aa38f577";

// ── Notion fetch ──

async function fetchNewsFromNotion(
  client: Client,
  daysBack: number,
): Promise<FetchedNewsItem[]> {
  const items: FetchedNewsItem[] = [];
  let cursor: string | undefined;
  const since = new Date();
  since.setDate(since.getDate() - daysBack);
  const sinceStr = since.toISOString().split("T")[0];

  do {
    const response = await client.dataSources.query({
      data_source_id: DATA_SOURCE_ID,
      filter: {
        property: "Scraped Date",
        date: { on_or_after: sinceStr },
      },
      start_cursor: cursor,
    });

    for (const page of response.results) {
      if (!("properties" in page)) continue;
      const props = page.properties;

      items.push({
        notionPageId: page.id,
        title: extractTitle(props["Title"]),
        source: extractSelect(props["Source"]),
        url: extractUrl(props["URL"]),
        summary: extractRichText(props["Summary"]),
        scrapedAt: extractDate(props["Scraped Date"]),
      });
    }

    cursor = response.has_more
      ? (response.next_cursor ?? undefined)
      : undefined;
  } while (cursor);

  return items;
}

// ── Property extractors ──

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractTitle(prop: any): string {
  if (prop?.type === "title" && Array.isArray(prop.title)) {
    return prop.title.map((t: { plain_text: string }) => t.plain_text).join("");
  }
  return "";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractRichText(prop: any): string {
  if (prop?.type === "rich_text" && Array.isArray(prop.rich_text)) {
    return prop.rich_text
      .map((t: { plain_text: string }) => t.plain_text)
      .join("");
  }
  return "";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractSelect(prop: any): string | null {
  if (prop?.type === "select" && prop.select?.name) {
    return prop.select.name;
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractUrl(prop: any): string | null {
  if (prop?.type === "url" && prop.url) {
    return prop.url;
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractDate(prop: any): string | null {
  if (prop?.type === "date" && prop.date?.start) {
    return prop.date.start;
  }
  return null;
}

// ── Summary ──

interface RunStats {
  fetched: number;
  duplicates: number;
  imported: number;
}

function printSummary(stats: RunStats) {
  console.log("\n── Summary ──");
  console.log(`Fetched from Notion: ${stats.fetched}`);
  console.log(`Already in DB (skipped): ${stats.duplicates}`);
  console.log(`Imported: ${stats.imported}`);
}

// ── Main ──

async function main() {
  const notionApiKey = process.env.NOTION_API_KEY;
  if (!notionApiKey) {
    console.error("NOTION_API_KEY is required. Set it in .env");
    process.exit(1);
  }

  const dbPath = path.join(process.cwd(), "command-center.db");
  const sqlite = new Database(dbPath);
  const db = drizzle(sqlite);
  const notionClient = new Client({ auth: notionApiKey });

  const stats: RunStats = { fetched: 0, duplicates: 0, imported: 0 };

  console.log(`Fetching news items from last ${DAYS_BACK} days...`);
  const fetched = await fetchNewsFromNotion(notionClient, DAYS_BACK);
  stats.fetched = fetched.length;

  const { newItems, alreadyExists } = deduplicateNewsItems(db, fetched);
  stats.duplicates = alreadyExists;

  console.log(
    `Fetched ${fetched.length} items, ${alreadyExists} already in DB, ${newItems.length} new`,
  );

  if (newItems.length === 0) {
    printSummary(stats);
    sqlite.close();
    return;
  }

  if (DRY_RUN) {
    for (const item of newItems) {
      console.log(
        `  [DRY] Would import: "${item.title}" (${item.source ?? "unknown"})`,
      );
    }
    printSummary(stats);
    sqlite.close();
    return;
  }

  for (const item of newItems) {
    db.insert(newsItems)
      .values({
        title: item.title,
        source: item.source,
        url: item.url,
        summary: item.summary,
        scrapedAt: item.scrapedAt,
      })
      .run();
    stats.imported++;
  }

  // Write last_refresh timestamp
  db.insert(systemStatus).values({ key: "last_refresh", value: new Date().toISOString(), updatedAt: new Date().toISOString() }).onConflictDoUpdate({ target: systemStatus.key, set: { value: new Date().toISOString(), updatedAt: new Date().toISOString() } }).run();

  printSummary(stats);
  sqlite.close();
}

main().catch((err) => {
  console.error("News import failed:", err);
  process.exit(1);
});
