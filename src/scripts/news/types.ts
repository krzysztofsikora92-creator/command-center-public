export interface FetchedNewsItem {
  notionPageId: string;
  title: string;
  source: string | null;
  url: string | null;
  summary: string;
  scrapedAt: string | null;
}
