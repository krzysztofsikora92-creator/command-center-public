import type { FetchedEmail, FilterResult, EmailClassification } from "./types";

// ── Newsletter patterns ──

const NEWSLETTER_FROM =
  /\b(noreply|no-reply|newsletter|marketing|digest|updates@|notifications@)\b/i;
const NEWSLETTER_SUBJECT =
  /\b(newsletter|digest|weekly roundup|monthly update)\b/i;
const UNSUBSCRIBE_BODY =
  /\b(unsubscribe|opt out|manage preferences|email preferences)\b/i;

// ── Calendar patterns ──

const CALENDAR_SUBJECT =
  /^(Accepted|Declined|Tentative|Canceled|Updated invitation|Zaproszenie|Zaktualizowane zaproszenie|Odwołano|Zaakceptowano):/i;
const CALENDAR_FROM = /\b(calendar-notification|calendar-server)\b/i;

// ── Notification patterns ──

const NOTIFICATION_FROM =
  /\b(jira@|github\.com|gitlab\.com|slack\.com|asana\.com|monday\.com|trello\.com|notion\.so|linear\.app|notifications\.google\.com|accounts\.google\.com|no-reply@google\.com|google\.com)\b/i;
const NOTIFICATION_SUBJECT =
  /^\[(JIRA|GitHub|GitLab)\]|^Security alert|^Sign-in attempt|^New sign-in|^New device signed in|security tip|secure your (Google )?account|Google Account (activity|security|alert)|review your.*account|account security/i;

// ── Meeting join / reminder patterns ──

const MEETING_WORDS = /\b(meeting|call|standup|sync|huddle)\b/i;
const MEETING_ACTION = /\b(join|attend|dial in)\b/i;
const MEETING_REMINDER_SUBJECT = /^(Reminder|Meeting reminder):/i;
const MEETING_LINK =
  /\b(zoom\.us|teams\.microsoft\.com|meet\.google\.com|webex\.com)\b/i;

// ── Personal / non-work patterns ──

const PERSONAL_DOMAINS = [
  "f1.com",
  "f1tv.formula1.com",
  "netflix.com",
  "spotify.com",
  "apple.com",
  "amazon.com",
  "paypal.com",
  "uber.com",
  "ubereats.com",
  "deliveroo.com",
  "booking.com",
  "airbnb.com",
  "steam.com",
  "playstation.com",
  "xbox.com",
  "youtube.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "tiktok.com",
  "reddit.com",
  "medium.com",
  "substack.com",
];
const PERSONAL_SUBJECT =
  /\b(subscription|receipt|invoice|order confirmation|shipping|delivery|your account|password reset|verify your email)\b/i;

// ── Auto-reply patterns ──

const AUTOREPLY_SUBJECT = /^(Out of Office|Automatic reply|Auto):/i;

export function filterEmail(email: FetchedEmail): FilterResult | null {
  // Auto-reply checks (before newsletter, since OOO can have "unsubscribe" footers)
  if (
    email.headers.autoSubmitted === "auto-replied" ||
    email.headers.autoSubmitted === "auto-generated"
  ) {
    return "filtered_autoreply";
  }
  if (email.headers.xAutoResponseSuppress) {
    return "filtered_autoreply";
  }
  if (AUTOREPLY_SUBJECT.test(email.subject)) {
    return "filtered_autoreply";
  }

  // Calendar checks
  if (
    email.headers.contentType?.includes("text/calendar") ||
    email.headers.contentType?.includes("application/ics")
  ) {
    return "filtered_calendar";
  }
  if (CALENDAR_SUBJECT.test(email.subject)) {
    return "filtered_calendar";
  }
  if (email.body.includes("BEGIN:VCALENDAR")) {
    return "filtered_calendar";
  }
  if (CALENDAR_FROM.test(email.from)) {
    return "filtered_calendar";
  }

  // Notification checks
  if (NOTIFICATION_FROM.test(email.from)) {
    return "filtered_notification";
  }
  if (NOTIFICATION_SUBJECT.test(email.subject)) {
    return "filtered_notification";
  }

  // Meeting join / reminder checks
  if (MEETING_REMINDER_SUBJECT.test(email.subject)) {
    return "filtered_meeting_join";
  }
  if (MEETING_ACTION.test(email.subject) && MEETING_WORDS.test(email.subject)) {
    return "filtered_meeting_join";
  }
  if (MEETING_LINK.test(email.body) && email.body.length < 500) {
    return "filtered_meeting_join";
  }

  // Personal / non-work checks
  if (isPersonalDomain(email.from)) {
    return "filtered_personal";
  }
  if (PERSONAL_SUBJECT.test(email.subject)) {
    return "filtered_personal";
  }

  // Newsletter checks
  if (email.headers.listUnsubscribe) {
    return "filtered_newsletter";
  }
  if (NEWSLETTER_SUBJECT.test(email.subject)) {
    return "filtered_newsletter";
  }
  if (NEWSLETTER_FROM.test(email.from) && UNSUBSCRIBE_BODY.test(email.body)) {
    return "filtered_newsletter";
  }
  if (UNSUBSCRIBE_BODY.test(email.body)) {
    return "filtered_newsletter";
  }

  return null;
}

function isPersonalDomain(from: string): boolean {
  const domainMatch = from.match(/@([a-z0-9.-]+)/i);
  if (!domainMatch) return false;
  const domain = domainMatch[1].toLowerCase();
  return PERSONAL_DOMAINS.some(
    (pd) => domain === pd || domain.endsWith("." + pd),
  );
}

// ── Classification ──

const DIRECT_REQUEST =
  /\b(can you|please|could you|I need|by .{1,20}(day|date|week)|deadline|asap|when can you)\b/i;
const THREAD_SUBJECT = /^Re:/i;

export function classifyEmail(email: FetchedEmail): EmailClassification {
  const isThread = THREAD_SUBJECT.test(email.subject);
  const isCc =
    email.cc.length > 0 &&
    email.to.toLowerCase().indexOf(email.cc.toLowerCase()) === -1;
  const isDirect =
    DIRECT_REQUEST.test(email.body) || DIRECT_REQUEST.test(email.subject);
  const isFwd = /^Fwd:/i.test(email.subject);

  if (isThread) return "thread_reply";
  if ((isFwd || isCc) && isDirect) return "fyi_with_action";
  if (isDirect) return "direct_request";
  return "unclear";
}
