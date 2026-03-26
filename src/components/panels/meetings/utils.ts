import type { Meeting } from "./types";

interface MeetingFilterOptions {
  client?: string;
  view?: string;
}

export function filterMeetings(
  meetings: Meeting[],
  options: MeetingFilterOptions = {},
): Meeting[] {
  let result = meetings;

  if (options.client) {
    result = result.filter((m) => m.client === options.client);
  }
  if (options.view === "today") {
    const todayStr = new Date().toISOString().split("T")[0];
    result = result.filter((m) => m.date && m.date.startsWith(todayStr));
  }

  return result;
}

export function sortByDate(meetings: Meeting[]): Meeting[] {
  return [...meetings].sort((a, b) => {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date.localeCompare(b.date);
  });
}

export function parseAttendees(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function formatMeetingDate(date: string | null): string {
  if (!date) return "\u2014";
  const d = new Date(date);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
