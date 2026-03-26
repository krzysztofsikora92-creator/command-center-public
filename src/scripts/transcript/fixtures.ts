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

// ── Transcript with clear action items (TTTR client) ──

export const tttrSync = make("page-tttr-1", {
  meetingTitle: "TTTR Weekly Sync",
  date: "2026-03-24",
  participants: "Kelly, Orla Anne, Krzysztof",
  transcript: [
    "00:00 Kelly: Good morning. Let's go through the sprint updates.",
    "00:02 Krzysztof: I finished the API integration for the marketplace.",
    "00:05 Orla Anne: Great. Can you review the PR by Wednesday?",
    "00:08 Kelly: Also, Krzysztof, please update the Tech To The Rescue blog post draft by Friday.",
    "00:12 Krzysztof: Sure, I'll handle both.",
    "00:15 Kelly: Orla, can you prepare the partner outreach list by Thursday?",
    "00:18 Orla Anne: Will do.",
  ].join("<br>"),
  actionItems:
    "- Review PR by Wednesday\n- Update blog post draft by Friday\n- Prepare partner outreach list by Thursday",
});

// ── Transcript with Innocap client context ──

export const innocapReview = make("page-innocap-1", {
  meetingTitle: "Innocap Newsletter Review",
  date: "2026-03-25",
  participants: "Kelly, Krzysztof, Katharina",
  transcript: [
    "00:00 Kelly: Let's discuss the Innocap newsletter layout.",
    "00:03 Krzysztof: I prepared two versions — single column and two column.",
    "00:06 Kelly: I think the single column with an intro paragraph works best.",
    "00:10 Kelly: Can you create a banner in Figma? Just swap 'Platform Perspectives' for 'Platform Highlights'.",
    "00:15 Krzysztof: Sure, I'll do that today and send it to you.",
    "00:18 Kelly: Katharina, please review the French translation by Wednesday.",
    "00:22 Katharina: Will do.",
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
