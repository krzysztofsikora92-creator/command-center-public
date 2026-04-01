import { db } from "@/db";
import { calendarEvents } from "@/db/schema";
import { gte, lte, and } from "drizzle-orm";

export interface CalendarEventRow {
  id: string;
  title: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  attendees: string | null;
  calendarSource: string | null;
  fetchedAt: string | null;
}

export async function getCalendarEvents(): Promise<CalendarEventRow[]> {
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const tomorrowEnd = new Date(now);
  tomorrowEnd.setDate(now.getDate() + 1);
  tomorrowEnd.setHours(23, 59, 59, 999);
  try {
    return db
      .select()
      .from(calendarEvents)
      .where(
        and(
          gte(calendarEvents.startTime, todayStart.toISOString()),
          lte(calendarEvents.startTime, tomorrowEnd.toISOString())
        )
      )
      .orderBy(calendarEvents.startTime)
      .all() as CalendarEventRow[];
  } catch {
    return [];
  }
}
