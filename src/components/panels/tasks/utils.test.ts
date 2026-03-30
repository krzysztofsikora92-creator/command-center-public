import { describe, it, expect } from "vitest";
import {
  filterTasks,
  sortByPriority,
  formatDueDate,
  formatSource,
} from "./utils";
import type { Task, TaskFilters } from "./types";

const today = new Date().toISOString().split("T")[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: "Test task",
    description: null,
    client: "Acme Corp",
    priority: "medium",
    status: "todo",
    source: "manual",
    sourceRef: null,
    dueDate: today,
    recurrence: null,
    recurrenceDayOfWeek: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("filterTasks", () => {
  const tasks: Task[] = [
    makeTask({
      id: 1,
      client: "Acme Corp",
      priority: "high",
      status: "todo",
      dueDate: today,
    }),
    makeTask({
      id: 2,
      client: "Northwind",
      priority: "medium",
      status: "in_progress",
      dueDate: tomorrow,
    }),
    makeTask({
      id: 3,
      client: "Acme Corp",
      priority: "low",
      status: "done",
      dueDate: yesterday,
    }),
    makeTask({
      id: 4,
      client: "Globex",
      priority: "high",
      status: "todo",
      dueDate: today,
    }),
  ];

  const noFilters: TaskFilters = { client: null, priority: null, status: null };

  it("returns all tasks when no filters applied", () => {
    expect(filterTasks(tasks, noFilters)).toHaveLength(4);
  });

  it("filters by client", () => {
    const result = filterTasks(tasks, { ...noFilters, client: "Acme Corp" });
    expect(result).toHaveLength(2);
    expect(result.every((t) => t.client === "Acme Corp")).toBe(true);
  });

  it("filters by priority", () => {
    const result = filterTasks(tasks, { ...noFilters, priority: "high" });
    expect(result).toHaveLength(2);
    expect(result.every((t) => t.priority === "high")).toBe(true);
  });

  it("filters by status", () => {
    const result = filterTasks(tasks, { ...noFilters, status: "todo" });
    expect(result).toHaveLength(2);
    expect(result.every((t) => t.status === "todo")).toBe(true);
  });

  it("combines multiple filters", () => {
    const result = filterTasks(tasks, {
      client: "Acme Corp",
      priority: "high",
      status: "todo",
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("filters to today's tasks when view is 'today'", () => {
    const result = filterTasks(tasks, noFilters, "today");
    expect(result).toHaveLength(2);
    expect(result.every((t) => t.dueDate === today)).toBe(true);
  });
});

describe("sortByPriority", () => {
  it("sorts high > medium > low", () => {
    const tasks = [
      makeTask({ id: 1, priority: "low" }),
      makeTask({ id: 2, priority: "high" }),
      makeTask({ id: 3, priority: "medium" }),
    ];
    const sorted = sortByPriority(tasks);
    expect(sorted.map((t) => t.priority)).toEqual(["high", "medium", "low"]);
  });

  it("places null priority last", () => {
    const tasks = [
      makeTask({ id: 1, priority: null }),
      makeTask({ id: 2, priority: "high" }),
    ];
    const sorted = sortByPriority(tasks);
    expect(sorted[0].priority).toBe("high");
    expect(sorted[1].priority).toBeNull();
  });
});

describe("formatDueDate", () => {
  it("returns formatted date for valid ISO date", () => {
    const result = formatDueDate("2026-03-26");
    expect(result).toBe("Mar 26, 2026");
  });

  it("returns dash for null", () => {
    expect(formatDueDate(null)).toBe("—");
  });
});

describe("formatSource", () => {
  it("formats email_inbox_1", () => {
    expect(formatSource("email_inbox_1")).toBe("Email 1");
  });

  it("formats email_inbox_2", () => {
    expect(formatSource("email_inbox_2")).toBe("Email 2");
  });

  it("formats meeting", () => {
    expect(formatSource("meeting")).toBe("Meeting");
  });

  it("formats manual", () => {
    expect(formatSource("manual")).toBe("Manual");
  });

  it("returns dash for null", () => {
    expect(formatSource(null)).toBe("—");
  });
});
