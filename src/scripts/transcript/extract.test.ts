import { describe, it, expect, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { extractFromTranscript, buildUserMessage } from "./llm-extract";
import { tttrSync, innocapReview, emptyTranscript } from "./fixtures";

function mockAnthropic(responseText: string): Anthropic {
  return {
    messages: {
      create: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: responseText }],
      }),
    },
  } as unknown as Anthropic;
}

const VALID_RESPONSE = JSON.stringify({
  summary:
    "Kelly led the weekly sync. Krzysztof finished the API integration. Three action items were assigned with deadlines this week.",
  tasks: [
    {
      title: "Review the marketplace PR",
      description: "Orla asked Krzysztof to review the PR by Wednesday.",
      client: "Tech To The Rescue",
      priority: "high",
      due_date: "2026-03-26",
      owner: "Krzysztof",
    },
    {
      title: "Update TTTR blog post draft",
      description:
        "Kelly asked Krzysztof to update the blog post draft by Friday.",
      client: "Tech To The Rescue",
      priority: "medium",
      due_date: "2026-03-28",
      owner: "Krzysztof",
    },
  ],
});

describe("extractFromTranscript", () => {
  it("extracts summary and tasks from valid JSON response", async () => {
    const client = mockAnthropic(VALID_RESPONSE);
    const result = await extractFromTranscript(client, tttrSync);
    expect(result.summary).toContain("Kelly led the weekly sync");
    expect(result.tasks).toHaveLength(2);
    expect(result.tasks[0].title).toBe("Review the marketplace PR");
    expect(result.tasks[0].client).toBe("Tech To The Rescue");
    expect(result.tasks[1].owner).toBe("Krzysztof");
  });

  it("handles markdown-wrapped JSON response", async () => {
    const wrapped =
      "Here is the analysis:\n```json\n" + VALID_RESPONSE + "\n```";
    const client = mockAnthropic(wrapped);
    const result = await extractFromTranscript(client, tttrSync);
    expect(result.summary).toContain("Kelly led the weekly sync");
    expect(result.tasks).toHaveLength(2);
  });

  it("returns empty tasks when no actionable items", async () => {
    const noTasks = JSON.stringify({
      summary: "Informational all-hands with no action items.",
      tasks: [],
    });
    const client = mockAnthropic(noTasks);
    const result = await extractFromTranscript(client, tttrSync);
    expect(result.summary).toContain("Informational");
    expect(result.tasks).toHaveLength(0);
  });

  it("returns empty result for unparseable response", async () => {
    const client = mockAnthropic("I could not process this transcript.");
    const result = await extractFromTranscript(client, emptyTranscript);
    expect(result.summary).toBe("");
    expect(result.tasks).toHaveLength(0);
  });

  it("validates priority values", async () => {
    const badPriority = JSON.stringify({
      summary: "Test meeting.",
      tasks: [
        {
          title: "Do something",
          description: "A task",
          client: null,
          priority: "critical",
          due_date: null,
          owner: null,
        },
      ],
    });
    const client = mockAnthropic(badPriority);
    const result = await extractFromTranscript(client, tttrSync);
    expect(result.tasks[0].priority).toBe("medium");
  });

  it("truncates title to 100 characters", async () => {
    const longTitle = JSON.stringify({
      summary: "Test.",
      tasks: [
        {
          title: "A".repeat(150),
          description: "desc",
          client: null,
          priority: "low",
          due_date: null,
          owner: null,
        },
      ],
    });
    const client = mockAnthropic(longTitle);
    const result = await extractFromTranscript(client, tttrSync);
    expect(result.tasks[0].title).toHaveLength(100);
  });
});

describe("buildUserMessage", () => {
  it("replaces <br> tags with newlines", () => {
    const msg = buildUserMessage(tttrSync);
    expect(msg).not.toContain("<br>");
    expect(msg).toContain("Kelly: Good morning");
  });

  it("truncates transcript to 8000 characters", () => {
    const longTranscript = {
      ...tttrSync,
      transcript: "A".repeat(10000),
    };
    const msg = buildUserMessage(longTranscript);
    expect(msg).toContain("[... truncated]");
  });

  it("includes meeting metadata", () => {
    const msg = buildUserMessage(innocapReview);
    expect(msg).toContain("Innocap Newsletter Review");
    expect(msg).toContain("2026-03-25");
    expect(msg).toContain("Kelly, Krzysztof, Katharina");
  });

  it("includes Tactiq action items when present", () => {
    const msg = buildUserMessage(tttrSync);
    expect(msg).toContain("Review PR by Wednesday");
  });
});
