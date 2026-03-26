import { describe, it, expect } from "vitest";
import {
  filterMeetings,
  sortByDate,
  parseAttendees,
  formatMeetingDate,
} from "./utils";
import type { Meeting } from "./types";

const today = new Date().toISOString().split("T")[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];

function makeMeeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: 1,
    title: "Test Meeting",
    date: `${today}T10:00:00.000Z`,
    attendees: JSON.stringify(["Alice", "Bob"]),
    summary: "A test summary.",
    transcriptPath: null,
    client: "Acme Corp",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("filterMeetings", () => {
  const meetings: Meeting[] = [
    makeMeeting({
      id: 1,
      client: "Acme Corp",
      date: `${today}T10:00:00.000Z`,
    }),
    makeMeeting({
      id: 2,
      client: "Northwind",
      date: `${yesterday}T14:00:00.000Z`,
    }),
    makeMeeting({
      id: 3,
      client: "Globex",
      date: `${tomorrow}T09:00:00.000Z`,
    }),
    makeMeeting({
      id: 4,
      client: null,
      date: `${today}T16:00:00.000Z`,
    }),
  ];

  it("returns all meetings when no filters", () => {
    expect(filterMeetings(meetings)).toHaveLength(4);
  });

  it("filters by client", () => {
    const result = filterMeetings(meetings, { client: "Acme Corp" });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("filters to today when view is 'today'", () => {
    const result = filterMeetings(meetings, { view: "today" });
    expect(result).toHaveLength(2);
    expect(result.every((m) => m.date?.startsWith(today))).toBe(true);
  });

  it("combines client and today filters", () => {
    const result = filterMeetings(meetings, {
      client: "Acme Corp",
      view: "today",
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });
});

describe("sortByDate", () => {
  it("sorts ascending by date", () => {
    const meetings = [
      makeMeeting({ id: 1, date: `${tomorrow}T10:00:00.000Z` }),
      makeMeeting({ id: 2, date: `${yesterday}T10:00:00.000Z` }),
      makeMeeting({ id: 3, date: `${today}T10:00:00.000Z` }),
    ];
    const sorted = sortByDate(meetings);
    expect(sorted.map((m) => m.id)).toEqual([2, 3, 1]);
  });

  it("places null dates last", () => {
    const meetings = [
      makeMeeting({ id: 1, date: null }),
      makeMeeting({ id: 2, date: `${today}T10:00:00.000Z` }),
    ];
    const sorted = sortByDate(meetings);
    expect(sorted[0].id).toBe(2);
    expect(sorted[1].id).toBe(1);
  });
});

describe("parseAttendees", () => {
  it("parses JSON array string", () => {
    expect(parseAttendees(JSON.stringify(["Alice", "Bob"]))).toEqual([
      "Alice",
      "Bob",
    ]);
  });

  it("returns empty array for null", () => {
    expect(parseAttendees(null)).toEqual([]);
  });

  it("returns empty array for invalid JSON", () => {
    expect(parseAttendees("not json")).toEqual([]);
  });
});

describe("formatMeetingDate", () => {
  it("formats ISO datetime", () => {
    const result = formatMeetingDate("2026-03-26T10:00:00.000Z");
    expect(result).toContain("Mar");
    expect(result).toContain("26");
    expect(result).toContain("2026");
  });

  it("returns dash for null", () => {
    expect(formatMeetingDate(null)).toBe("—");
  });
});
