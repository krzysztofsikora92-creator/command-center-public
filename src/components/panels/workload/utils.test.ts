import { describe, it, expect } from "vitest";
import {
  aggregateByClient,
  aggregateByPriority,
  aggregateByStatus,
} from "./utils";
import type { Task } from "@/components/panels/tasks/types";

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: "Test",
    description: null,
    client: "Acme Corp",
    priority: "medium",
    status: "todo",
    source: "manual",
    sourceRef: null,
    dueDate: null,
    recurrence: null,
    recurrenceDayOfWeek: null,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

describe("aggregateByClient", () => {
  it("counts tasks per client", () => {
    const tasks = [
      makeTask({ id: 1, client: "Acme Corp" }),
      makeTask({ id: 2, client: "Acme Corp" }),
      makeTask({ id: 3, client: "Northwind" }),
      makeTask({ id: 4, client: "Globex" }),
    ];
    const result = aggregateByClient(tasks);
    expect(result).toEqual([
      { name: "Acme Corp", value: 2 },
      { name: "Globex", value: 1 },
      { name: "Northwind", value: 1 },
    ]);
  });

  it("groups null client as 'Unassigned'", () => {
    const tasks = [
      makeTask({ id: 1, client: null }),
      makeTask({ id: 2, client: "Acme Corp" }),
    ];
    const result = aggregateByClient(tasks);
    expect(result).toContainEqual({ name: "Unassigned", value: 1 });
  });

  it("returns empty array for no tasks", () => {
    expect(aggregateByClient([])).toEqual([]);
  });
});

describe("aggregateByPriority", () => {
  it("counts tasks per priority in order high, medium, low", () => {
    const tasks = [
      makeTask({ id: 1, priority: "high" }),
      makeTask({ id: 2, priority: "high" }),
      makeTask({ id: 3, priority: "medium" }),
      makeTask({ id: 4, priority: "low" }),
      makeTask({ id: 5, priority: "low" }),
      makeTask({ id: 6, priority: "low" }),
    ];
    const result = aggregateByPriority(tasks);
    expect(result).toEqual([
      { name: "High", value: 2 },
      { name: "Medium", value: 1 },
      { name: "Low", value: 3 },
    ]);
  });

  it("omits priorities with zero count", () => {
    const tasks = [makeTask({ id: 1, priority: "high" })];
    const result = aggregateByPriority(tasks);
    expect(result).toEqual([{ name: "High", value: 1 }]);
  });

  it("groups null priority as 'Unset'", () => {
    const tasks = [makeTask({ id: 1, priority: null })];
    const result = aggregateByPriority(tasks);
    expect(result).toEqual([{ name: "Unset", value: 1 }]);
  });
});

describe("aggregateByStatus", () => {
  it("counts tasks per status in order todo, in_progress, done", () => {
    const tasks = [
      makeTask({ id: 1, status: "todo" }),
      makeTask({ id: 2, status: "todo" }),
      makeTask({ id: 3, status: "in_progress" }),
      makeTask({ id: 4, status: "done" }),
    ];
    const result = aggregateByStatus(tasks);
    expect(result).toEqual([
      { name: "Todo", value: 2 },
      { name: "In Progress", value: 1 },
      { name: "Done", value: 1 },
    ]);
  });

  it("omits statuses with zero count", () => {
    const tasks = [makeTask({ id: 1, status: "done" })];
    const result = aggregateByStatus(tasks);
    expect(result).toEqual([{ name: "Done", value: 1 }]);
  });
});
