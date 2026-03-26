export interface NewsItem {
  id: number;
  title: string;
  source: string | null;
  url: string | null;
  summary: string | null;
  scrapedAt: string | null;
}

export interface NewsFilters {
  source: string | null;
  dateFrom: string | null;
  dateTo: string | null;
}
