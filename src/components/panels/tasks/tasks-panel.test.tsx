import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TasksPanel } from "./index";
import type { Task } from "./types";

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

const sampleTasks: Task[] = [
  makeTask({
    id: 1,
    title: "Review Q1 report",
    client: "Acme Corp",
    priority: "high",
    status: "todo",
    source: "email_inbox_1",
    dueDate: today,
  }),
  makeTask({
    id: 2,
    title: "Design landing page",
    client: "Northwind",
    priority: "medium",
    status: "in_progress",
    source: "meeting",
    dueDate: tomorrow,
  }),
  makeTask({
    id: 3,
    title: "Audit dependencies",
    client: "Globex",
    priority: "low",
    status: "done",
    source: "manual",
    dueDate: yesterday,
  }),
];

vi.mock("./actions", () => ({
  createTask: vi.fn().mockResolvedValue({ id: 99 }),
  updateTaskStatus: vi.fn().mockResolvedValue(undefined),
}));

describe("TasksPanel", () => {
  describe("states", () => {
    it("renders loading state", () => {
      render(<TasksPanel tasks={[]} loading />);
      expect(screen.getByText("Tasks")).toBeInTheDocument();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });

    it("renders error state", () => {
      render(
        <TasksPanel tasks={[]} error="Could not load tasks from database" />,
      );
      expect(
        screen.getByText("Could not load tasks from database"),
      ).toBeInTheDocument();
    });

    it("renders empty state when no tasks", () => {
      render(<TasksPanel tasks={[]} />);
      expect(screen.getByText(/no tasks/i)).toBeInTheDocument();
    });

    it("renders table with correct column headers", () => {
      render(<TasksPanel tasks={sampleTasks} />);
      expect(screen.getByRole("table")).toBeInTheDocument();
      expect(screen.getByText("Title")).toBeInTheDocument();
      expect(screen.getByText("Client")).toBeInTheDocument();
      expect(screen.getByText("Priority")).toBeInTheDocument();
      expect(screen.getByText("Status")).toBeInTheDocument();
      expect(screen.getByText("Due")).toBeInTheDocument();
      expect(screen.getByText("Source")).toBeInTheDocument();
    });

    it("renders all provided tasks", () => {
      render(<TasksPanel tasks={sampleTasks} />);
      expect(screen.getByText("Review Q1 report")).toBeInTheDocument();
      expect(screen.getByText("Design landing page")).toBeInTheDocument();
      expect(screen.getByText("Audit dependencies")).toBeInTheDocument();
    });
  });

  describe("filtering", () => {
    it("filters tasks by client using native select", async () => {
      const user = userEvent.setup();
      render(<TasksPanel tasks={sampleTasks} />);

      const clientFilter = screen.getByLabelText("Filter by client");
      await user.selectOptions(clientFilter, "Acme Corp");

      expect(screen.getByText("Review Q1 report")).toBeInTheDocument();
      expect(screen.queryByText("Design landing page")).not.toBeInTheDocument();
      expect(screen.queryByText("Audit dependencies")).not.toBeInTheDocument();
    });

    it("filters tasks by priority", async () => {
      const user = userEvent.setup();
      render(<TasksPanel tasks={sampleTasks} />);

      const priorityFilter = screen.getByLabelText("Filter by priority");
      await user.selectOptions(priorityFilter, "high");

      expect(screen.getByText("Review Q1 report")).toBeInTheDocument();
      expect(screen.queryByText("Design landing page")).not.toBeInTheDocument();
    });

    it("filters tasks by status", async () => {
      const user = userEvent.setup();
      render(<TasksPanel tasks={sampleTasks} />);

      const statusFilter = screen.getByLabelText("Filter by status");
      await user.selectOptions(statusFilter, "done");

      expect(screen.getByText("Audit dependencies")).toBeInTheDocument();
      expect(screen.queryByText("Review Q1 report")).not.toBeInTheDocument();
    });

    it("pre-filters to client when initialClient is set", () => {
      render(<TasksPanel tasks={sampleTasks} initialClient="Northwind" />);

      expect(screen.getByText("Design landing page")).toBeInTheDocument();
      expect(screen.queryByText("Review Q1 report")).not.toBeInTheDocument();
      expect(screen.queryByText("Audit dependencies")).not.toBeInTheDocument();
    });

    it("shows only today's tasks when initialView is 'today'", () => {
      render(<TasksPanel tasks={sampleTasks} initialView="today" />);

      expect(screen.getByText("Review Q1 report")).toBeInTheDocument();
      expect(screen.queryByText("Design landing page")).not.toBeInTheDocument();
      expect(screen.queryByText("Audit dependencies")).not.toBeInTheDocument();
    });

    it("sorts by priority (high first) when initialView is 'priority'", () => {
      render(<TasksPanel tasks={sampleTasks} initialView="priority" />);

      const rows = screen.getAllByRole("row");
      // row[0] is header, data rows start at index 1
      expect(rows[1]).toHaveTextContent("Review Q1 report");
      expect(rows[2]).toHaveTextContent("Design landing page");
      expect(rows[3]).toHaveTextContent("Audit dependencies");
    });
  });

  describe("create task", () => {
    it("shows 'New Task' button", () => {
      render(<TasksPanel tasks={sampleTasks} />);
      expect(
        screen.getByRole("button", { name: /new task/i }),
      ).toBeInTheDocument();
    });

    it("opens dialog when 'New Task' is clicked", async () => {
      const user = userEvent.setup();
      render(<TasksPanel tasks={sampleTasks} />);

      await user.click(screen.getByRole("button", { name: /new task/i }));

      expect(screen.getByText("Create Task")).toBeInTheDocument();
      expect(screen.getByLabelText("Title")).toBeInTheDocument();
      expect(screen.getByLabelText("Description")).toBeInTheDocument();
    });
  });
});
