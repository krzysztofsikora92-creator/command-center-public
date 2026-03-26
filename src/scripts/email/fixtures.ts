import type { FetchedEmail, EmailHeaders } from "./types";

const NULL_HEADERS: EmailHeaders = {
  listUnsubscribe: null,
  autoSubmitted: null,
  xAutoResponseSuppress: null,
  xMailer: null,
  contentType: "text/plain",
};

function make(
  id: string,
  overrides: Partial<FetchedEmail> = {},
  headerOverrides: Partial<EmailHeaders> = {},
): FetchedEmail {
  return {
    messageId: id,
    subject: "Test",
    from: "person@company.com",
    to: "me@company.com",
    cc: "",
    body: "Body text.",
    date: new Date("2026-03-26T10:00:00Z"),
    headers: { ...NULL_HEADERS, ...headerOverrides },
    ...overrides,
  };
}

// ── 5 Actionable work emails (should PASS filter) ──

export const workEmail1 = make("work-1", {
  subject: "Can you review the Q3 deck by Friday?",
  from: "alice@acmecorp.com",
  body: "Hi, I need your feedback on the Q3 deck. Please review and send comments by end of week. Thanks!",
});

export const workEmail2 = make("work-2", {
  subject: "Re: Project timeline update",
  from: "bob@northwind.com",
  body: "Following up on our call — could you send me the revised timeline? I need it by Tuesday for the board meeting.",
});

export const workEmail3 = make("work-3", {
  subject: "Fwd: Client feedback on mockups",
  from: "carol@globex.com",
  cc: "me@company.com",
  body: "FYI — the client sent feedback. Key items:\n- Please fix the color scheme on page 3\n- Update the hero section copy\nLet me know when these are done.",
});

export const workEmail4 = make("work-4", {
  subject: "Budget approval needed",
  from: "dave@company.com",
  body: "Please approve the attached budget for the marketing campaign. Deadline is next Monday.",
});

export const workEmail5 = make("work-5", {
  subject: "Re: Re: Database migration plan",
  from: "eve@company.com",
  body: "Sounds good. I'll handle the staging env. Can you take care of the production migration script? ASAP please.",
});

// ── 5 Newsletters (should be FILTERED) ──

export const newsletter1 = make("news-1", {
  subject: "Your Weekly Digest: Top Tech News",
  from: "newsletter@techdigest.com",
  body: "This week in tech: AI advances, new frameworks, and more. To unsubscribe, click here.",
});

export const newsletter2 = make(
  "news-2",
  {
    subject: "March Newsletter: Company Updates",
    from: "updates@company.com",
    body: "Monthly update from the team. Manage your email preferences at the link below.",
  },
  { listUnsubscribe: "<mailto:unsub@company.com>" },
);

export const newsletter3 = make("news-3", {
  subject: "Weekly Roundup: Industry Insights",
  from: "noreply@insights.io",
  body: "Your curated weekly roundup. If you wish to opt out of these emails, click here.",
});

export const newsletter4 = make("news-4", {
  subject: "New features this month",
  from: "marketing@saasproduct.com",
  body: "Check out our latest features! Unsubscribe from these updates: https://example.com/unsub",
});

export const newsletter5 = make("news-5", {
  subject: "Digest: What you missed this week",
  from: "digest@newssite.com",
  body: "Your weekly digest is here. To manage preferences, visit your settings page.",
});

// ── 3 Calendar invites (should be FILTERED) ──

export const calendar1 = make(
  "cal-1",
  {
    subject: "Accepted: Weekly standup @ Mon 10am",
    from: "calendar-notification@google.com",
    body: "alice@example.com has accepted the invitation.",
  },
  { contentType: "text/calendar" },
);

export const calendar2 = make("cal-2", {
  subject: "Updated invitation: Design Review",
  from: "person@company.com",
  body: "BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Design Review\nEND:VEVENT\nEND:VCALENDAR",
});

export const calendar3 = make("cal-3", {
  subject: "Declined: Sprint retrospective",
  from: "calendar-server@outlook.com",
  body: "bob@company.com has declined the meeting.",
});

export const calendar4 = make("cal-4", {
  subject:
    "Zaproszenie: sync - pon. 23 mar 2026 1pm - 2pm (CET) (user@example.com)",
  from: "person@company.com",
  body: "Zaproszenie na spotkanie.",
});

export const calendar5 = make("cal-5", {
  subject: "Zaktualizowane zaproszenie: Retro ACC - pon. 13 kwi 2026 2:30pm",
  from: "person@company.com",
  body: "Zaktualizowane zaproszenie na spotkanie.",
});

// ── 2 Automated notifications (should be FILTERED) ──

export const notification1 = make("notif-1", {
  subject: "[GitHub] New pull request: Fix login bug #42",
  from: "notifications@github.com",
  body: "alice opened a new pull request in repo/project.",
});

export const notification2 = make(
  "notif-2",
  {
    subject: "Out of Office: Bob Smith",
    from: "bob@company.com",
    body: "I am currently out of the office and will return on April 1st.",
  },
  { autoSubmitted: "auto-replied" },
);

// ── 3 Meeting join / reminder emails (should be FILTERED) ──

export const meetingJoin1 = make("meet-1", {
  subject: "Join the standup call",
  from: "person@company.com",
  body: "Join the meeting: https://zoom.us/j/123456789",
});

export const meetingJoin2 = make("meet-2", {
  subject: "Reminder: Weekly sync meeting",
  from: "person@company.com",
  body: "Don't forget our sync today at 2pm. https://meet.google.com/abc-defg-hij",
});

export const meetingJoin3 = make("meet-3", {
  subject: "Meeting reminder: Sprint planning",
  from: "person@company.com",
  body: "Sprint planning starts in 15 min. https://teams.microsoft.com/l/meetup-join/abc",
});

// ── 3 Personal / non-work emails (should be FILTERED) ──

export const personal1 = make("pers-1", {
  subject: "Important Information about your F1 TV Subscription",
  from: "noreply@f1tv.formula1.com",
  body: "Your subscription has been renewed for the 2026 season.",
});

export const personal2 = make("pers-2", {
  subject: "Your order confirmation #12345",
  from: "orders@amazon.com",
  body: "Thank you for your order. Your package will arrive by Thursday.",
});

export const personal3 = make("pers-3", {
  subject: "Password reset requested",
  from: "security@netflix.com",
  body: "We received a request to reset your password. Click the link below.",
});

export const MEETING_JOINS = [meetingJoin1, meetingJoin2, meetingJoin3];
export const PERSONALS = [personal1, personal2, personal3];

export const ALL_FIXTURES = [
  workEmail1,
  workEmail2,
  workEmail3,
  workEmail4,
  workEmail5,
  newsletter1,
  newsletter2,
  newsletter3,
  newsletter4,
  newsletter5,
  calendar1,
  calendar2,
  calendar3,
  calendar4,
  calendar5,
  notification1,
  notification2,
  meetingJoin1,
  meetingJoin2,
  meetingJoin3,
  personal1,
  personal2,
  personal3,
];

export const WORK_EMAILS = [
  workEmail1,
  workEmail2,
  workEmail3,
  workEmail4,
  workEmail5,
];
export const NEWSLETTERS = [
  newsletter1,
  newsletter2,
  newsletter3,
  newsletter4,
  newsletter5,
];
export const CALENDARS = [
  calendar1,
  calendar2,
  calendar3,
  calendar4,
  calendar5,
];
export const NOTIFICATIONS = [notification1, notification2];
