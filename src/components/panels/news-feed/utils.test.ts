import { describe, it, expect } from "vitest";
import { filterNewsItems, formatScrapedDate } from "./utils";
import type { NewsItem, NewsFilters } from "./types";

function localDateStr(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const today = localDateStr(new Date());
const yesterday = localDateStr(new Date(Date.now() - 86400000));
const twoDaysAgo = localDateStr(new Date(Date.now() - 172800000));

function makeNewsItem(overrides: Partial<NewsItem> = {}): NewsItem {
  return {
    id: 1,
    title: "Test Article",
    source: "TechCrunch",
    url: "https://example.com/article",
    summary: "A test article summary.",
    scrapedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("filterNewsItems", () => {
  const items: NewsItem[] = [
    makeNewsItem({
      id: 1,
      source: "TechCrunch",
      scrapedAt: `${today}T10:00:00.000Z`,
    }),
    makeNewsItem({
      id: 2,
      source: "Hacker News",
      scrapedAt: `${yesterday}T14:00:00.000Z`,
    }),
    makeNewsItem({
      id: 3,
      source: "TechCrunch",
      scrapedAt: `${twoDaysAgo}T08:00:00.000Z`,
    }),
    makeNewsItem({
      id: 4,
      source: "Reuters",
      scrapedAt: `${today}T16:00:00.000Z`,
    }),
  ];

  const noFilters: NewsFilters = {
    source: null,
    dateFrom: null,
    dateTo: null,
  };

  it("returns all items when no filters applied", () => {
    expect(filterNewsItems(items, noFilters)).toHaveLength(4);
  });

  it("filters by source", () => {
    const result = filterNewsItems(items, {
      ...noFilters,
      source: "TechCrunch",
    });
    expect(result).toHaveLength(2);
    expect(result.every((n) => n.source === "TechCrunch")).toBe(true);
  });

  it("filters by dateFrom", () => {
    const result = filterNewsItems(items, {
      ...noFilters,
      dateFrom: yesterday,
    });
    expect(result).toHaveLength(3);
    expect(result.find((n) => n.id === 3)).toBeUndefined();
  });

  it("filters by dateTo", () => {
    const result = filterNewsItems(items, { ...noFilters, dateTo: yesterday });
    expect(result).toHaveLength(2);
    expect(result.every((n) => n.id === 2 || n.id === 3)).toBe(true);
  });

  it("filters by date range", () => {
    const result = filterNewsItems(items, {
      ...noFilters,
      dateFrom: yesterday,
      dateTo: yesterday,
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(2);
  });

  it("combines source and date filters", () => {
    const result = filterNewsItems(items, {
      source: "TechCrunch",
      dateFrom: today,
      dateTo: null,
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("filters to today when view is 'today'", () => {
    const result = filterNewsItems(items, noFilters, "today");
    expect(result).toHaveLength(2);
    expect(result.every((n) => n.scrapedAt?.startsWith(today))).toBe(true);
  });
});

describe("formatScrapedDate", () => {
  it("formats ISO datetime to readable date", () => {
    expect(formatScrapedDate("2026-03-26T10:00:00.000Z")).toBe("Mar 26, 2026");
  });

  it("returns dash for null", () => {
    expect(formatScrapedDate(null)).toBe("—");
  });
});
