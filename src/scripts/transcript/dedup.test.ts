import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { deduplicateTranscripts } from "./dedup";
import { processedTranscripts } from "../../db/schema";
import type { FetchedTranscript } from "./types";

function makeTranscript(id: string): FetchedTranscript {
  return {
    notionPageId: id,
    meetingTitle: `Meeting ${id}`,
    date: "2026-03-24",
    participants: "Alice, Bob",
    transcript: "00:00 Alice: Hello.",
    actionItems: "",
  };
}

let sqlite: ReturnType<typeof Database>;
let db: ReturnType<typeof drizzle>;

beforeEach(() => {
  sqlite = new Database(":memory:");
  db = drizzle(sqlite);
  migrate(db, { migrationsFolder: "./drizzle" });
});

afterEach(() => {
  sqlite.close();
});

describe("deduplicateTranscripts", () => {
  it("passes all transcripts when none are processed", () => {
    const transcripts = Array.from({ length: 5 }, (_, i) =>
      makeTranscript(`page-${i}`),
    );
    const result = deduplicateTranscripts(db, transcripts);
    expect(result.newTranscripts).toHaveLength(5);
    expect(result.alreadyProcessed).toBe(0);
  });

  it("skips transcripts already in processed_transcripts", () => {
    const now = new Date().toISOString();
    for (let i = 0; i < 3; i++) {
      db.insert(processedTranscripts)
        .values({
          notionPageId: `page-${i}`,
          meetingTitle: `Meeting ${i}`,
          meetingDate: "2026-03-24",
          result: "no_tasks",
          tasksCreated: 0,
          processedAt: now,
        })
        .run();
    }

    const transcripts = Array.from({ length: 5 }, (_, i) =>
      makeTranscript(`page-${i}`),
    );
    const result = deduplicateTranscripts(db, transcripts);
    expect(result.newTranscripts).toHaveLength(2);
    expect(result.alreadyProcessed).toBe(3);
  });

  it("returns zero when all transcripts are already processed", () => {
    const now = new Date().toISOString();
    for (let i = 0; i < 5; i++) {
      db.insert(processedTranscripts)
        .values({
          notionPageId: `page-${i}`,
          meetingTitle: `Meeting ${i}`,
          meetingDate: "2026-03-24",
          result: "extracted_tasks",
          tasksCreated: 1,
          processedAt: now,
        })
        .run();
    }

    const transcripts = Array.from({ length: 5 }, (_, i) =>
      makeTranscript(`page-${i}`),
    );
    const result = deduplicateTranscripts(db, transcripts);
    expect(result.newTranscripts).toHaveLength(0);
    expect(result.alreadyProcessed).toBe(5);
  });

  it("handles empty input", () => {
    const result = deduplicateTranscripts(db, []);
    expect(result.newTranscripts).toHaveLength(0);
    expect(result.alreadyProcessed).toBe(0);
  });
});
