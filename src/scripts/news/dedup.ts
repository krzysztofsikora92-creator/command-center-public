import { newsItems } from "../../db/schema";
import type { FetchedNewsItem } from "./types";

export interface DeduplicationResult {
  newItems: FetchedNewsItem[];
  alreadyExists: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DrizzleDB = { select: (...args: any[]) => any };

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url.toLowerCase().trim());
    u.search = ""; // strip query params
    const host = u.hostname.replace(/^www\./, "");
    const path = u.pathname.replace(/\/+$/, ""); // strip trailing slashes
    return `${host}${path}`;
  } catch {
    return url.toLowerCase().trim();
  }
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().trim().replace(/\s+/g, " ");
}

export function deduplicateNewsItems(
  db: DrizzleDB,
  items: FetchedNewsItem[],
): DeduplicationResult {
  if (items.length === 0) return { newItems: [], alreadyExists: 0 };

  // Get all existing URLs and titles from DB
  const existingRows = db
    .select({ url: newsItems.url, title: newsItems.title })
    .from(newsItems)
    .all() as { url: string | null; title: string }[];

  const existingNormUrls = new Set(
    existingRows
      .filter((r) => r.url)
      .map((r) => normalizeUrl(r.url!))
  );
  const existingNormTitles = new Set(
    existingRows.map((r) => normalizeTitle(r.title))
  );

  const newItems: FetchedNewsItem[] = [];
  let alreadyExists = 0;

  for (const item of items) {
    const normUrl = item.url ? normalizeUrl(item.url) : null;
    const normTitle = normalizeTitle(item.title);
    if (
      (normUrl && existingNormUrls.has(normUrl)) ||
      existingNormTitles.has(normTitle)
    ) {
      alreadyExists++;
    } else {
      newItems.push(item);
      // Add to sets so we deduplicate within the current batch too
      if (normUrl) existingNormUrls.add(normUrl);
      existingNormTitles.add(normTitle);
    }
  }

  return { newItems, alreadyExists };
}
