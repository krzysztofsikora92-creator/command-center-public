import type { FetchedTranscript } from "./types";

function make(
  id: string,
  overrides: Partial<FetchedTranscript> = {},
): FetchedTranscript {
  return {
    notionPageId: id,
    meetingTitle: "Test Meeting",
    date: "2026-03-24",
    participants: "Alice, Bob",
    transcript:
      "00:00 Alice: Hello.<br>00:01 Bob: Hi, let's get started.<br>00:02 Alice: Sure.",
    actionItems: "",
    ...overrides,
  };
}

// ── Transcript with clear action items (Client A) ──

export const tttrSync = make("page-client-a-1", {
  meetingTitle: "Client A Weekly Sync",
  date: "2026-03-24",
  participants: "Sarah, Emma, Alex",
  transcript: [
    "00:00 Sarah: Good morning. Let's go through the sprint updates.",
    "00:02 Alex: I finished the API integration for the marketplace.",
    "00:05 Emma: Great. Can you review the PR by Wednesday?",
    "00:08 Sarah: Also, Alex, please update the blog post draft by Friday.",
    "00:12 Alex: Sure, I'll handle both.",
    "00:15 Sarah: Emma, can you prepare the partner outreach list by Thursday?",
    "00:18 Emma: Will do.",
  ].join("<br>"),
  actionItems:
    "- Review PR by Wednesday\n- Update blog post draft by Friday\n- Prepare partner outreach list by Thursday",
});

// ── Transcript with Client B context ──

export const innocapReview = make("page-client-b-1", {
  meetingTitle: "Client B Newsletter Review",
  date: "2026-03-25",
  participants: "Sarah, Alex, Emma",
  transcript: [
    "00:00 Sarah: Let's discuss the newsletter layout.",
    "00:03 Alex: I prepared two versions — single column and two column.",
    "00:06 Sarah: I think the single column with an intro paragraph works best.",
    "00:10 Sarah: Can you create a banner in Figma?",
    "00:15 Alex: Sure, I'll do that today and send it to you.",
    "00:18 Sarah: Emma, please review the translation by Wednesday.",
    "00:22 Emma: Will do.",
  ].join("<br>"),
  actionItems: "",
});

// ── Purely informational meeting (no tasks) ──

export const informational = make("page-info-1", {
  meetingTitle: "Team All-Hands",
  date: "2026-03-23",
  participants: "Everyone",
  transcript: [
    "00:00 CEO: Welcome everyone to the monthly all-hands.",
    "00:05 CEO: Q1 revenue is up 15% compared to last year.",
    "00:10 CEO: Our customer satisfaction scores are at an all-time high.",
    "00:15 CEO: Thank you all for your hard work. No questions? Great, see you next month.",
  ].join("<br>"),
  actionItems: "",
});

// ── Empty transcript ──

export const emptyTranscript = make("page-empty-1", {
  meetingTitle: "Quick Sync",
  date: "2026-03-22",
  participants: "Alice, Bob",
  transcript: "",
  actionItems: "",
});

export const ALL_FIXTURES = [
  tttrSync,
  innocapReview,
  informational,
  emptyTranscript,
];
