import { describe, it, expect } from "vitest";
import { formatNoteTimestamp, sortByNewest } from "./utils";
import type { Note } from "./types";

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 1,
    content: "Test note",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("sortByNewest", () => {
  it("sorts by updatedAt descending", () => {
    const notes = [
      makeNote({ id: 1, updatedAt: "2026-03-24T10:00:00.000Z" }),
      makeNote({ id: 2, updatedAt: "2026-03-26T10:00:00.000Z" }),
      makeNote({ id: 3, updatedAt: "2026-03-25T10:00:00.000Z" }),
    ];
    const sorted = sortByNewest(notes);
    expect(sorted.map((n) => n.id)).toEqual([2, 3, 1]);
  });

  it("falls back to createdAt when updatedAt is null", () => {
    const notes = [
      makeNote({
        id: 1,
        updatedAt: null,
        createdAt: "2026-03-24T10:00:00.000Z",
      }),
      makeNote({
        id: 2,
        updatedAt: null,
        createdAt: "2026-03-26T10:00:00.000Z",
      }),
    ];
    const sorted = sortByNewest(notes);
    expect(sorted[0].id).toBe(2);
  });

  it("places null dates last", () => {
    const notes = [
      makeNote({ id: 1, updatedAt: null, createdAt: null }),
      makeNote({ id: 2, updatedAt: "2026-03-26T10:00:00.000Z" }),
    ];
    const sorted = sortByNewest(notes);
    expect(sorted[0].id).toBe(2);
  });
});

describe("formatNoteTimestamp", () => {
  it("formats ISO datetime", () => {
    const result = formatNoteTimestamp("2026-03-26T10:00:00.000Z");
    expect(result).toContain("Mar");
    expect(result).toContain("26");
    expect(result).toContain("2026");
  });

  it("returns dash for null", () => {
    expect(formatNoteTimestamp(null)).toBe("—");
  });
});
