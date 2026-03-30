import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { WorkloadPanel } from "./index";
import type { Task } from "@/components/panels/tasks/types";

// Recharts uses ResizeObserver internally
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", MockResizeObserver);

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

const sampleTasks: Task[] = [
  makeTask({ id: 1, client: "Acme Corp", priority: "high", status: "todo" }),
  makeTask({
    id: 2,
    client: "Acme Corp",
    priority: "medium",
    status: "in_progress",
  }),
  makeTask({ id: 3, client: "Northwind", priority: "low", status: "done" }),
  makeTask({ id: 4, client: "Globex", priority: "high", status: "todo" }),
];

describe("WorkloadPanel", () => {
  describe("states", () => {
    it("renders loading state", () => {
      render(<WorkloadPanel tasks={[]} loading />);
      expect(screen.getByText("Workload Overview")).toBeInTheDocument();
      expect(screen.queryByText("Deadlines")).not.toBeInTheDocument();
    });

    it("renders error state", () => {
      render(<WorkloadPanel tasks={[]} error="Could not load workload data" />);
      expect(
        screen.getByText("Could not load workload data"),
      ).toBeInTheDocument();
    });

    it("renders empty state when no tasks", () => {
      render(<WorkloadPanel tasks={[]} />);
      expect(screen.getByText(/no workload data/i)).toBeInTheDocument();
    });

    it("renders three chart sections", () => {
      render(<WorkloadPanel tasks={sampleTasks} />);
      expect(screen.getByText("Deadlines")).toBeInTheDocument();
      expect(screen.getByText("By Priority")).toBeInTheDocument();
      expect(screen.getByText("By Status")).toBeInTheDocument();
    });
  });

  describe("client view filtering", () => {
    it("filters to single client when initialClient is set", () => {
      render(<WorkloadPanel tasks={sampleTasks} initialClient="Acme Corp" />);
      // Deadlines chart should not appear when filtered to one client
      expect(screen.queryByText("Deadlines")).not.toBeInTheDocument();
      // Priority and status charts should still render
      expect(screen.getByText("By Priority")).toBeInTheDocument();
      expect(screen.getByText("By Status")).toBeInTheDocument();
    });
  });
});
