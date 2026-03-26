import { inArray } from "drizzle-orm";
import { newsItems } from "../../db/schema";
import type { FetchedNewsItem } from "./types";

export interface DeduplicationResult {
  newItems: FetchedNewsItem[];
  alreadyExists: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DrizzleDB = { select: (...args: any[]) => any };

export function deduplicateNewsItems(
  db: DrizzleDB,
  items: FetchedNewsItem[],
): DeduplicationResult {
  if (items.length === 0) {
    return { newItems: [], alreadyExists: 0 };
  }

  const withUrl = items.filter((i) => i.url !== null);
  const withoutUrl = items.filter((i) => i.url === null);

  if (withUrl.length === 0) {
    return { newItems: items, alreadyExists: 0 };
  }

  const urls = withUrl.map((i) => i.url!);

  const existing = db
    .select({ url: newsItems.url })
    .from(newsItems)
    .where(inArray(newsItems.url, urls))
    .all() as { url: string }[];

  const existingSet = new Set(existing.map((r) => r.url));
  const newWithUrl = withUrl.filter((i) => !existingSet.has(i.url!));

  return {
    newItems: [...newWithUrl, ...withoutUrl],
    alreadyExists: withUrl.length - newWithUrl.length,
  };
}
