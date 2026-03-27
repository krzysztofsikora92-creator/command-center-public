import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewsFeedPanel } from "./index";
import type { NewsItem } from "./types";

const today = new Date().toISOString().split("T")[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
const twoDaysAgo = new Date(Date.now() - 172800000).toISOString().split("T")[0];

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

const sampleItems: NewsItem[] = [
  makeNewsItem({
    id: 1,
    title: "React 19 Released",
    source: "TechCrunch",
    summary: "React 19 brings compiler optimizations.",
    url: "https://example.com/react-19",
    scrapedAt: `${today}T10:00:00.000Z`,
  }),
  makeNewsItem({
    id: 2,
    title: "SQLite Hits 1 Trillion",
    source: "Hacker News",
    summary: "SQLite surpasses 1 trillion deployments.",
    url: "https://example.com/sqlite",
    scrapedAt: `${yesterday}T14:00:00.000Z`,
  }),
  makeNewsItem({
    id: 3,
    title: "OWASP Top 10 Updated",
    source: "InfoSec Weekly",
    summary: "AI security risks added to the list.",
    url: "https://example.com/owasp",
    scrapedAt: `${twoDaysAgo}T08:00:00.000Z`,
  }),
];

describe("NewsFeedPanel", () => {
  describe("states", () => {
    it("renders loading state", () => {
      render(<NewsFeedPanel items={[]} loading />);
      expect(screen.getByText("News Feed")).toBeInTheDocument();
      expect(screen.queryByText("React 19 Released")).not.toBeInTheDocument();
    });

    it("renders error state", () => {
      render(
        <NewsFeedPanel items={[]} error="Could not load news from database" />,
      );
      expect(
        screen.getByText("Could not load news from database"),
      ).toBeInTheDocument();
    });

    it("renders empty state when no items", () => {
      render(<NewsFeedPanel items={[]} />);
      expect(screen.getByText(/no news/i)).toBeInTheDocument();
    });

    it("renders all provided news items as cards", () => {
      render(<NewsFeedPanel items={sampleItems} />);
      expect(screen.getByText("React 19 Released")).toBeInTheDocument();
      expect(screen.getByText("SQLite Hits 1 Trillion")).toBeInTheDocument();
      expect(screen.getByText("OWASP Top 10 Updated")).toBeInTheDocument();
    });

    it("shows title, source, summary, and scraped date on each card", () => {
      render(<NewsFeedPanel items={[sampleItems[0]]} />);
      expect(screen.getByText("React 19 Released")).toBeInTheDocument();
      const sourceTexts = screen.getAllByText("TechCrunch");
      expect(sourceTexts.length).toBeGreaterThanOrEqual(1);
      expect(
        screen.getByText("React 19 brings compiler optimizations."),
      ).toBeInTheDocument();
      const expectedDate = new Date(`${today}T10:00:00.000Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      expect(screen.getByText(expectedDate)).toBeInTheDocument();
    });

    it("renders title as a link when url is present", () => {
      render(<NewsFeedPanel items={[sampleItems[0]]} />);
      const link = screen.getByRole("link", { name: "React 19 Released" });
      expect(link).toHaveAttribute("href", "https://example.com/react-19");
    });
  });

  describe("filtering", () => {
    it("filters by source", async () => {
      const user = userEvent.setup();
      render(<NewsFeedPanel items={sampleItems} />);

      const sourceFilter = screen.getByLabelText("Filter by source");
      await user.selectOptions(sourceFilter, "TechCrunch");

      expect(screen.getByText("React 19 Released")).toBeInTheDocument();
      expect(
        screen.queryByText("SQLite Hits 1 Trillion"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("OWASP Top 10 Updated"),
      ).not.toBeInTheDocument();
    });

    it("filters by date range using from input", async () => {
      const user = userEvent.setup();
      render(<NewsFeedPanel items={sampleItems} />);

      const dateFrom = screen.getByLabelText("Date from");
      await user.clear(dateFrom);
      await user.type(dateFrom, today);

      expect(screen.getByText("React 19 Released")).toBeInTheDocument();
      expect(
        screen.queryByText("SQLite Hits 1 Trillion"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("OWASP Top 10 Updated"),
      ).not.toBeInTheDocument();
    });

    it("shows only today's items when initialView is 'today'", () => {
      render(<NewsFeedPanel items={sampleItems} initialView="today" />);

      expect(screen.getByText("React 19 Released")).toBeInTheDocument();
      expect(
        screen.queryByText("SQLite Hits 1 Trillion"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("OWASP Top 10 Updated"),
      ).not.toBeInTheDocument();
    });
  });
});
