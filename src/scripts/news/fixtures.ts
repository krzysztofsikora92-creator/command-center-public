import type { FetchedNewsItem } from "./types";

function make(
  id: string,
  overrides: Partial<FetchedNewsItem> = {},
): FetchedNewsItem {
  return {
    notionPageId: id,
    title: "Test News Item",
    source: "RSS",
    url: `https://example.com/article-${id}`,
    summary: "A test news summary.",
    scrapedAt: "2026-03-26",
    ...overrides,
  };
}

export const rssItem = make("news-rss-1", {
  title: "Salesforce rolls out new Slackbot AI agent",
  source: "RSS",
  url: "https://venturebeat.com/salesforce-slackbot",
  summary: "Salesforce launches AI agent for Slack as competition heats up.",
  scrapedAt: "2026-03-26",
});

export const redditItem = make("news-reddit-1", {
  title: "Built a tool that cuts Webflow hosting bandwidth",
  source: "Reddit",
  url: "https://reddit.com/r/webflow/comments/abc",
  summary: "Developer shares bandwidth optimization tool for Webflow sites.",
  scrapedAt: "2026-03-25",
});

export const githubItem = make("news-github-1", {
  title: "[anthropics/claude-code] v2.1.79",
  source: "GitHub",
  url: "https://github.com/anthropics/claude-code/releases/tag/v2.1.79",
  summary: "New release of Claude Code with bug fixes.",
  scrapedAt: "2026-03-26",
});

export const hackerNewsItem = make("news-hn-1", {
  title: "How to solve almost any problem with Claude Code",
  source: "HackerNews",
  url: "https://news.ycombinator.com/item?id=12345",
  summary: "Discussion on problem-solving approaches using Claude Code.",
  scrapedAt: "2026-03-24",
});

export const noUrlItem = make("news-nourl-1", {
  title: "Item without URL",
  source: "RSS",
  url: null,
  summary: "This item has no URL.",
  scrapedAt: "2026-03-26",
});

export const ALL_FIXTURES = [
  rssItem,
  redditItem,
  githubItem,
  hackerNewsItem,
  noUrlItem,
];
