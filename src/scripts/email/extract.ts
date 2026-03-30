import type { ParsedEmail, ExtractedTask } from "./types";

const LOW_KEYWORDS =
  /\b(fyi|low priority|not urgent|nice to have|when you can)\b/i;
const HIGH_KEYWORDS =
  /\b(urgent|critical|asap|blocker|immediately|emergency)\b/i;
const ACTION_PREFIX = /^(?:action|todo|task|please|need to|follow up)\s*:?\s*/i;
const SUBJECT_ACTION =
  /^(?:ACTION|TODO|TASK|URGENT|CRITICAL|RE:\s*(?:ACTION|TODO|TASK|URGENT))\s*:\s*/i;
const BULLET_ACTION =
  /^[-*•]\s*(?:(?:ACTION|TODO|TASK|FOLLOW UP|PLEASE)\s*:\s*)?(.+)/i;
const DATE_ISO = /\b(\d{4}-\d{2}-\d{2})\b/;

const DAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

export function detectPriority(text: string): "high" | "medium" | "low" {
  if (LOW_KEYWORDS.test(text)) return "low";
  if (HIGH_KEYWORDS.test(text)) return "high";
  return "medium";
}

export function detectClient(
  text: string,
  knownClients: string[],
): string | null {
  const lower = text.toLowerCase();
  for (const client of knownClients) {
    if (lower.includes(client.toLowerCase())) return client;
  }
  return null;
}

export function extractDueDate(
  text: string,
  referenceDate?: Date,
): string | null {
  const isoMatch = text.match(DATE_ISO);
  if (isoMatch) return isoMatch[1];

  const ref = referenceDate ?? new Date();

  const tomorrowMatch = /\bby\s+tomorrow\b/i.test(text);
  if (tomorrowMatch) {
    return offsetDate(ref, 1);
  }

  const endOfWeek = /\bby\s+end\s+of\s+(?:the\s+)?week\b/i.test(text);
  if (endOfWeek) {
    const daysUntilFriday = (5 - ref.getDay() + 7) % 7 || 7;
    return offsetDate(ref, daysUntilFriday);
  }

  const dayMatch = text.match(
    /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  );
  if (dayMatch) {
    const targetDay = DAYS.indexOf(dayMatch[1].toLowerCase());
    const currentDay = ref.getDay();
    const daysAhead = (targetDay - currentDay + 7) % 7 || 7;
    return offsetDate(ref, daysAhead);
  }

  return null;
}

function offsetDate(ref: Date, days: number): string {
  const d = new Date(ref);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

export function extractTasks(
  email: ParsedEmail,
  knownClients: string[],
): ExtractedTask[] {
  const tasks: ExtractedTask[] = [];
  const fullText = `${email.subject}\n${email.body}`;
  const priority = detectPriority(fullText);
  const client = detectClient(fullText, knownClients);
  const refDate = email.date ?? new Date();

  // Extract from bullet points in body
  const lines = email.body.split("\n");
  for (const line of lines) {
    const match = line.trim().match(BULLET_ACTION);
    if (match && isActionable(match[1])) {
      const raw = match[1].trim();
      const title = cleanTitle(raw);
      const dueDate = extractDueDate(raw, refDate);
      tasks.push({
        title,
        description: email.body.trim(),
        client,
        priority,
        dueDate,
        owner: null,
      });
    }
  }

  // Extract from subject if it has an action prefix and no bullet tasks found
  if (tasks.length === 0 && SUBJECT_ACTION.test(email.subject)) {
    const title = email.subject.replace(SUBJECT_ACTION, "").trim();
    const cleanedTitle = cleanTitle(title);
    const dueDate =
      extractDueDate(email.subject, refDate) ??
      extractDueDate(email.body, refDate);
    tasks.push({
      title: cleanedTitle,
      description: email.body.trim(),
      client,
      priority,
      dueDate,
      owner: null,
    });
  }

  return tasks;
}

function cleanTitle(raw: string): string {
  return raw
    .replace(ACTION_PREFIX, "")
    .replace(/\s+by\s+\d{4}-\d{2}-\d{2}/, "")
    .replace(DATE_ISO, "")
    .replace(/\s+by\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isActionable(text: string): boolean {
  return (
    ACTION_PREFIX.test(text) ||
    /\b(update|send|review|prepare|fix|deploy|create|write|check|follow up)\b/i.test(
      text,
    )
  );
}
