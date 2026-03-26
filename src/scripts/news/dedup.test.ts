import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { deduplicateNewsItems } from "./dedup";
import { newsItems } from "../../db/schema";
import type { FetchedNewsItem } from "./types";

function makeItem(id: string, url: string | null = null): FetchedNewsItem {
  return {
    notionPageId: id,
    title: `News ${id}`,
    source: "RSS",
    url: url ?? `https://example.com/${id}`,
    summary: "Summary.",
    scrapedAt: "2026-03-26",
  };
}

let sqlite: ReturnType<typeof Database>;
let db: ReturnType<typeof drizzle>;

beforeEach(() => {
  sqlite = new Database(":memory:");
  db = drizzle(sqlite);
  migrate(db, { migrationsFolder: "./drizzle" });
});

afterEach(() => {
  sqlite.close();
});

describe("deduplicateNewsItems", () => {
  it("passes all items when none exist in DB", () => {
    const items = Array.from({ length: 5 }, (_, i) => makeItem(`item-${i}`));
    const result = deduplicateNewsItems(db, items);
    expect(result.newItems).toHaveLength(5);
    expect(result.alreadyExists).toBe(0);
  });

  it("skips items whose URL already exists in news_items", () => {
    for (let i = 0; i < 3; i++) {
      db.insert(newsItems)
        .values({
          title: `Existing ${i}`,
          source: "RSS",
          url: `https://example.com/item-${i}`,
          summary: "Old.",
          scrapedAt: "2026-03-25",
        })
        .run();
    }

    const items = Array.from({ length: 5 }, (_, i) => makeItem(`item-${i}`));
    const result = deduplicateNewsItems(db, items);
    expect(result.newItems).toHaveLength(2);
    expect(result.alreadyExists).toBe(3);
  });

  it("returns zero when all URLs already exist", () => {
    for (let i = 0; i < 5; i++) {
      db.insert(newsItems)
        .values({
          title: `Existing ${i}`,
          source: "RSS",
          url: `https://example.com/item-${i}`,
          summary: "Old.",
          scrapedAt: "2026-03-25",
        })
        .run();
    }

    const items = Array.from({ length: 5 }, (_, i) => makeItem(`item-${i}`));
    const result = deduplicateNewsItems(db, items);
    expect(result.newItems).toHaveLength(0);
    expect(result.alreadyExists).toBe(5);
  });

  it("handles empty input", () => {
    const result = deduplicateNewsItems(db, []);
    expect(result.newItems).toHaveLength(0);
    expect(result.alreadyExists).toBe(0);
  });

  it("always passes items with null URL (cannot dedup)", () => {
    const items = [makeItem("no-url-1", null), makeItem("no-url-2", null)];
    // Override url to null
    items[0].url = null;
    items[1].url = null;

    const result = deduplicateNewsItems(db, items);
    expect(result.newItems).toHaveLength(2);
    expect(result.alreadyExists).toBe(0);
  });
});
