import type { NewsItem, NewsFilters } from "./types";

export function filterNewsItems(
  items: NewsItem[],
  filters: NewsFilters,
  view?: string,
): NewsItem[] {
  let result = items;

  if (filters.source) {
    result = result.filter((n) => n.source === filters.source);
  }
  if (filters.dateFrom) {
    result = result.filter(
      (n) => n.scrapedAt && n.scrapedAt.slice(0, 10) >= filters.dateFrom!,
    );
  }
  if (filters.dateTo) {
    result = result.filter(
      (n) => n.scrapedAt && n.scrapedAt.slice(0, 10) <= filters.dateTo!,
    );
  }
  if (view === "today") {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    result = result.filter(
      (n) => n.scrapedAt && n.scrapedAt.startsWith(todayStr),
    );
  }

  return result;
}

export function formatScrapedDate(date: string | null): string {
  if (!date) return "\u2014";
  const d = new Date(date);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
