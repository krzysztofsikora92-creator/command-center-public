"use client";

import { useState } from "react";
import { PanelShell } from "@/components/panels/PanelShell";
import { ExternalLink, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_VISIBLE = 10;
import { filterNewsItems, formatScrapedDate } from "./utils";
import type { NewsItem, NewsFilters } from "./types";

interface NewsFeedPanelProps {
  items: NewsItem[];
  loading?: boolean;
  error?: string | null;
  initialView?: string;
  fullPage?: boolean;
}

export function NewsFeedPanel({
  items,
  loading,
  error,
  initialView,
  fullPage,
}: NewsFeedPanelProps) {
  const [filters, setFilters] = useState<NewsFilters>({
    source: null,
    dateFrom: null,
    dateTo: null,
  });

  const [expanded, setExpanded] = useState(false);
  const allFiltered = filterNewsItems(items, filters, initialView);
  const displayed = fullPage ? allFiltered : (expanded ? allFiltered : allFiltered.slice(0, MAX_VISIBLE));
  const hasMore = !fullPage && allFiltered.length > MAX_VISIBLE;
  const sources = [
    ...new Set(items.map((n) => n.source).filter(Boolean)),
  ] as string[];

  return (
    <PanelShell title="News Feed" accent="indigo" loading={loading} error={error} fullPage={fullPage}>
      {items.length === 0 && !loading && !error ? (
        <p className="text-sm text-muted-foreground">No news items found.</p>
      ) : (
        <>
          <NewsFiltersBar
            filters={filters}
            sources={sources}
            onFilterChange={setFilters}
          />
          <div className="space-y-1 -mx-4">
            {displayed.map((item) => (
              <NewsCard key={item.id} item={item} />
            ))}
          </div>
          {hasMore && (
            <button
              className="w-full mt-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Show less" : `Show ${allFiltered.length - MAX_VISIBLE} more`}
              <ChevronDown className={cn("w-3 h-3 transition-transform", expanded && "rotate-180")} />
            </button>
          )}
        </>
      )}
    </PanelShell>
  );
}

const FILTER_SELECT_CLASS =
  "h-8 rounded-md border border-border bg-secondary px-2.5 text-[13px] text-foreground cursor-pointer";
const DATE_INPUT_CLASS =
  "h-8 rounded-md border border-border bg-secondary px-2.5 text-[13px] text-foreground";

interface NewsFiltersBarProps {
  filters: NewsFilters;
  sources: string[];
  onFilterChange: (filters: NewsFilters) => void;
}

function NewsFiltersBar({
  filters,
  sources,
  onFilterChange,
}: NewsFiltersBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 mb-3">
      <select
        aria-label="Filter by source"
        className={FILTER_SELECT_CLASS}
        value={filters.source ?? ""}
        onChange={(e) =>
          onFilterChange({ ...filters, source: e.target.value || null })
        }
      >
        <option value="">All Sources</option>
        {sources.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <input
        type="date"
        aria-label="Date from"
        className={DATE_INPUT_CLASS}
        value={filters.dateFrom ?? ""}
        onChange={(e) =>
          onFilterChange({ ...filters, dateFrom: e.target.value || null })
        }
      />
      <input
        type="date"
        aria-label="Date to"
        className={DATE_INPUT_CLASS}
        value={filters.dateTo ?? ""}
        onChange={(e) =>
          onFilterChange({ ...filters, dateTo: e.target.value || null })
        }
      />
    </div>
  );
}

const SOURCE_COLORS: Record<string, string> = {
  RSS: "text-amber",
  Reddit: "text-orange-400",
  HackerNews: "text-orange-500",
  GitHub: "text-violet-400",
};

function NewsCard({ item }: { item: NewsItem }) {
  return (
    <div className="px-4 py-2.5 hover:bg-accent/30 transition-colors border-b border-border/30 last:border-0">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-medium text-foreground hover:text-primary transition-colors inline-flex items-center gap-1 group"
            >
              {item.title}
              <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </a>
          ) : (
            <p className="text-[13px] font-medium">{item.title}</p>
          )}
          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
            {item.source && (
              <span
                className={`font-mono font-medium ${SOURCE_COLORS[item.source] ?? "text-muted-foreground"}`}
              >
                {item.source}
              </span>
            )}
            {item.source && item.scrapedAt && (
              <span className="text-border">&middot;</span>
            )}
            {item.scrapedAt && (
              <span className="font-mono">
                {formatScrapedDate(item.scrapedAt)}
              </span>
            )}
          </div>
        </div>
      </div>
      {item.summary && (
        <p className="mt-1 text-xs text-muted-foreground line-clamp-1">
          {item.summary}
        </p>
      )}
    </div>
  );
}
