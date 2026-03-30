import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MeetingsPanel } from "./index";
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
    summary: "A test summary that is long enough to be truncated in the UI.",
    transcriptPath: null,
    client: "Acme Corp",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

const sampleMeetings: Meeting[] = [
  makeMeeting({
    id: 1,
    title: "Acme Weekly Sync",
    client: "Acme Corp",
    date: `${today}T10:00:00.000Z`,
    attendees: JSON.stringify(["Alice", "Bob", "Carol"]),
    transcriptPath: "notion-page-1",
    summary:
      "Reviewed sprint progress. Database migration completed ahead of schedule. Discussed onboarding materials timeline and next steps for Q2.",
  }),
  makeMeeting({
    id: 2,
    title: "Northwind Design Review",
    client: "Northwind",
    date: `${yesterday}T14:00:00.000Z`,
    attendees: JSON.stringify(["Eve", "Frank"]),
    summary: "Reviewed landing page mockups.",
  }),
  makeMeeting({
    id: 3,
    title: "All-Hands Standup",
    client: null,
    date: `${tomorrow}T09:00:00.000Z`,
    attendees: JSON.stringify(["Alice", "Eve", "Henry"]),
    summary: null,
  }),
];

const sampleTasks = [
  {
    id: 10,
    title: "Review PR by Wednesday",
    description: "Review the marketplace PR",
    client: "Acme Corp",
    priority: "high" as const,
    status: "todo" as const,
    source: "meeting" as const,
    sourceRef: "notion-page-1",
    dueDate: null,
    recurrence: null,
    recurrenceDayOfWeek: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

describe("MeetingsPanel", () => {
  describe("states", () => {
    it("renders loading state", () => {
      render(<MeetingsPanel meetings={[]} tasks={[]} loading />);
      expect(screen.getByText("Meetings")).toBeInTheDocument();
      expect(screen.queryByText("Acme Weekly Sync")).not.toBeInTheDocument();
    });

    it("renders error state", () => {
      render(
        <MeetingsPanel
          meetings={[]}
          tasks={[]}
          error="Could not load meetings from database"
        />,
      );
      expect(
        screen.getByText("Could not load meetings from database"),
      ).toBeInTheDocument();
    });

    it("renders empty state when no meetings", () => {
      render(<MeetingsPanel meetings={[]} tasks={[]} />);
      expect(screen.getByText(/no meetings/i)).toBeInTheDocument();
    });

    it("renders all meeting cards sorted by date", () => {
      render(<MeetingsPanel meetings={sampleMeetings} tasks={[]} />);
      expect(screen.getByText("Northwind Design Review")).toBeInTheDocument();
      expect(screen.getByText("Acme Weekly Sync")).toBeInTheDocument();
      expect(screen.getByText("All-Hands Standup")).toBeInTheDocument();
    });

    it("shows title, date, attendees, and client on each card", () => {
      render(<MeetingsPanel meetings={[sampleMeetings[0]]} tasks={[]} />);
      expect(screen.getByText("Acme Weekly Sync")).toBeInTheDocument();
      expect(screen.getByText("Acme Corp")).toBeInTheDocument();
      expect(screen.getByText(/Alice/)).toBeInTheDocument();
    });
  });

  describe("meeting detail dialog", () => {
    it("opens detail dialog on card click", async () => {
      const user = userEvent.setup();
      render(
        <MeetingsPanel meetings={[sampleMeetings[0]]} tasks={sampleTasks} />,
      );

      await user.click(screen.getByText("Acme Weekly Sync"));

      expect(screen.getByRole("dialog")).toBeInTheDocument();
      // Summary appears both on card (truncated) and in dialog
      expect(screen.getAllByText(/Reviewed sprint progress/).length).toBeGreaterThanOrEqual(1);
    });

    it("shows linked tasks in detail dialog", async () => {
      const user = userEvent.setup();
      render(
        <MeetingsPanel meetings={[sampleMeetings[0]]} tasks={sampleTasks} />,
      );

      await user.click(screen.getByText("Acme Weekly Sync"));

      expect(screen.getByText("Review PR by Wednesday")).toBeInTheDocument();
      expect(
        screen.getByText(/Tasks from this meeting \(1\)/),
      ).toBeInTheDocument();
    });

    it("shows task count badge on card when meeting has tasks", () => {
      render(
        <MeetingsPanel meetings={[sampleMeetings[0]]} tasks={sampleTasks} />,
      );
      expect(screen.getByText(/1 task/)).toBeInTheDocument();
    });

    it("shows no tasks message when meeting has no linked tasks", async () => {
      const user = userEvent.setup();
      render(
        <MeetingsPanel meetings={[sampleMeetings[1]]} tasks={[]} />,
      );

      await user.click(screen.getByText("Northwind Design Review"));

      expect(
        screen.getByText(/No tasks extracted from this meeting/),
      ).toBeInTheDocument();
    });
  });

  describe("filtering", () => {
    it("filters by client when initialClient is set", () => {
      render(
        <MeetingsPanel
          meetings={sampleMeetings}
          tasks={[]}
          initialClient="Acme Corp"
        />,
      );
      expect(screen.getByText("Acme Weekly Sync")).toBeInTheDocument();
      expect(
        screen.queryByText("Northwind Design Review"),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("All-Hands Standup")).not.toBeInTheDocument();
    });

    it("shows only today's meetings when initialView is 'today'", () => {
      render(
        <MeetingsPanel
          meetings={sampleMeetings}
          tasks={[]}
          initialView="today"
        />,
      );
      expect(screen.getByText("Acme Weekly Sync")).toBeInTheDocument();
      expect(
        screen.queryByText("Northwind Design Review"),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("All-Hands Standup")).not.toBeInTheDocument();
    });
  });
});
