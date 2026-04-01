import * as ical from "node-ical";

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string; // ISO
  endTime: string; // ISO
  location: string | null;
  attendees: string[]; // email addresses
  calendarSource: string;
}

function resolveParameterValue(
  val: ical.ParameterValue | null | undefined
): string | null {
  if (!val) return null;
  if (typeof val === "string") return val;
  return val.val ?? null;
}

function resolveAttendeeEmail(
  att: ical.Attendee | null | undefined
): string | null {
  if (!att) return null;
  let raw: string | null = null;
  if (typeof att === "string") {
    raw = att;
  } else if (att && typeof att === "object" && "val" in att) {
    raw = typeof att.val === "string" ? att.val : null;
  }
  if (!raw) return null;
  return raw.replace(/^mailto:/i, "");
}

export async function fetchCalendarEvents(
  icsUrl: string
): Promise<CalendarEvent[]> {
  try {
    const data = await ical.async.fromURL(icsUrl);

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(now);
    tomorrowEnd.setDate(now.getDate() + 1);
    tomorrowEnd.setHours(23, 59, 59, 999);

    const events: CalendarEvent[] = [];

    for (const component of Object.values(data)) {
      if (!component || component.type !== "VEVENT") continue;

      const vevent = component as ical.VEvent;

      // Handle recurring events gracefully — skip if no start
      if (!vevent.start) continue;

      const start = new Date(vevent.start);
      const end = vevent.end ? new Date(vevent.end) : new Date(start);

      // Filter to today and tomorrow only
      if (start > tomorrowEnd || end < todayStart) continue;

      // Extract attendee emails
      const attendees: string[] = [];
      if (vevent.attendee) {
        const attendeeList = Array.isArray(vevent.attendee)
          ? vevent.attendee
          : [vevent.attendee];
        for (const att of attendeeList) {
          const email = resolveAttendeeEmail(att);
          if (email) attendees.push(email);
        }
      }

      const title = resolveParameterValue(vevent.summary) ?? "(No title)";
      const location = resolveParameterValue(vevent.location);

      events.push({
        id: vevent.uid ?? `${title}-${start.toISOString()}`,
        title,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        location,
        attendees,
        calendarSource: icsUrl,
      });
    }

    // Sort by start time
    events.sort((a, b) => a.startTime.localeCompare(b.startTime));

    return events;
  } catch (err) {
    console.warn("fetchCalendarEvents error:", err);
    return [];
  }
}
