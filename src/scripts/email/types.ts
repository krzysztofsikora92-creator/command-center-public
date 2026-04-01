export interface FetchedEmail {
  messageId: string;
  subject: string;
  from: string;
  to: string;
  cc: string;
  body: string;
  date: Date | null;
  headers: EmailHeaders;
}

export interface EmailHeaders {
  listUnsubscribe: string | null;
  autoSubmitted: string | null;
  xAutoResponseSuppress: string | null;
  xMailer: string | null;
  contentType: string | null;
}

export type FilterResult =
  | "filtered_newsletter"
  | "filtered_calendar"
  | "filtered_notification"
  | "filtered_autoreply"
  | "filtered_meeting_join"
  | "filtered_personal";

export type EmailClassification =
  | "direct_request"
  | "fyi_with_action"
  | "thread_reply"
  | "unclear";

export interface ClassifiedEmail extends FetchedEmail {
  classification: EmailClassification;
}

export interface ExtractedTask {
  title: string;
  description: string;
  client: string | null;
  priority: "high" | "medium" | "low";
  dueDate: string | null;
  owner: string | null;
  groupId?: string | null;
  groupLabel?: string | null;
}

export type ProcessedResult =
  | "extracted_tasks"
  | "no_tasks"
  | "extraction_error"
  | FilterResult;

// Keep backward-compatible alias for old extract.ts tests
export interface ParsedEmail {
  messageId: string;
  subject: string;
  from: string;
  body: string;
  date: Date | null;
}
