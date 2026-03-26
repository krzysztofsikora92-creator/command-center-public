import { describe, it, expect } from "vitest";
import {
  extractTasks,
  detectPriority,
  detectClient,
  extractDueDate,
} from "./extract";
import type { ParsedEmail } from "./types";

function makeEmail(overrides: Partial<ParsedEmail> = {}): ParsedEmail {
  return {
    messageId: "msg-001",
    subject: "Test email",
    from: "alice@example.com",
    body: "This is a test email body.",
    date: new Date("2026-03-26T10:00:00Z"),
    ...overrides,
  };
}

describe("detectPriority", () => {
  it("returns 'high' for urgent keywords", () => {
    expect(detectPriority("URGENT: fix the login bug")).toBe("high");
    expect(detectPriority("This is critical and needs attention")).toBe("high");
    expect(detectPriority("ASAP please handle this")).toBe("high");
    expect(detectPriority("This is a blocker for release")).toBe("high");
  });

  it("returns 'low' for low-priority keywords", () => {
    expect(detectPriority("FYI: new design guidelines")).toBe("low");
    expect(detectPriority("Low priority: update docs when you can")).toBe(
      "low",
    );
    expect(detectPriority("Not urgent but nice to have")).toBe("low");
  });

  it("returns 'medium' by default", () => {
    expect(detectPriority("Please review the PR")).toBe("medium");
    expect(detectPriority("Follow up on client meeting")).toBe("medium");
  });
});

describe("detectClient", () => {
  const knownClients = ["Acme Corp", "Northwind", "Globex"];

  it("detects known client in text", () => {
    expect(
      detectClient("Meeting notes for Acme Corp project", knownClients),
    ).toBe("Acme Corp");
    expect(
      detectClient("Northwind wants a new landing page", knownClients),
    ).toBe("Northwind");
  });

  it("returns null when no client found", () => {
    expect(
      detectClient("Generic email about nothing", knownClients),
    ).toBeNull();
  });

  it("is case-insensitive", () => {
    expect(detectClient("Work for ACME CORP this week", knownClients)).toBe(
      "Acme Corp",
    );
  });
});

describe("extractDueDate", () => {
  it("extracts explicit date patterns (YYYY-MM-DD)", () => {
    expect(extractDueDate("Please complete by 2026-04-01")).toBe("2026-04-01");
  });

  it("extracts 'by Friday' relative to a reference date", () => {
    // Reference: Thursday 2026-03-26
    const result = extractDueDate(
      "Finish this by Friday",
      new Date("2026-03-26"),
    );
    expect(result).toBe("2026-03-27");
  });

  it("extracts 'by tomorrow'", () => {
    const result = extractDueDate(
      "Need this by tomorrow",
      new Date("2026-03-26"),
    );
    expect(result).toBe("2026-03-27");
  });

  it("extracts 'by end of week'", () => {
    // Reference: Thursday 2026-03-26 → Friday 2026-03-27
    const result = extractDueDate(
      "Deliver by end of week",
      new Date("2026-03-26"),
    );
    expect(result).toBe("2026-03-27");
  });

  it("returns null when no date found", () => {
    expect(extractDueDate("No deadline mentioned")).toBeNull();
  });
});

describe("extractTasks", () => {
  const knownClients = ["Acme Corp", "Northwind", "Globex"];

  it("extracts a task from subject-only actionable email", () => {
    const email = makeEmail({
      subject: "ACTION: Review Q2 budget proposal",
      body: "Please review the attached budget proposal for Acme Corp.",
    });
    const tasks = extractTasks(email, knownClients);
    expect(tasks.length).toBeGreaterThanOrEqual(1);
    expect(tasks[0].title).toBe("Review Q2 budget proposal");
    expect(tasks[0].client).toBe("Acme Corp");
  });

  it("extracts tasks from bullet points in body", () => {
    const email = makeEmail({
      subject: "Action items from today's meeting",
      body: [
        "Hi team,",
        "",
        "Here are the action items:",
        "- TODO: Update the API docs by 2026-04-01",
        "- ACTION: Send invoice to Northwind",
        "- Please review the test plan",
        "",
        "Thanks",
      ].join("\n"),
    });
    const tasks = extractTasks(email, knownClients);
    expect(tasks.length).toBeGreaterThanOrEqual(2);
    const titles = tasks.map((t) => t.title);
    expect(titles).toContain("Update the API docs");
    expect(titles).toContain("Send invoice to Northwind");
  });

  it("detects priority from email content", () => {
    const email = makeEmail({
      subject: "URGENT: Deploy hotfix to production",
      body: "Critical bug in checkout. Needs immediate fix.",
    });
    const tasks = extractTasks(email, knownClients);
    expect(tasks[0].priority).toBe("high");
  });

  it("extracts due date when present", () => {
    const email = makeEmail({
      subject: "ACTION: Prepare slides by 2026-04-05",
      body: "Need the presentation ready for the board meeting.",
    });
    const tasks = extractTasks(email, knownClients);
    expect(tasks[0].dueDate).toBe("2026-04-05");
  });

  it("returns empty array for non-actionable email", () => {
    const email = makeEmail({
      subject: "Newsletter: March updates",
      body: "Here are the latest company updates. No action needed.",
    });
    const tasks = extractTasks(email, knownClients);
    expect(tasks).toHaveLength(0);
  });

  it("uses body as description", () => {
    const email = makeEmail({
      subject: "TODO: Fix the login page",
      body: "Users are getting 403 errors on the settings page after login.",
    });
    const tasks = extractTasks(email, knownClients);
    expect(tasks[0].description).toContain("403 errors");
  });
});
