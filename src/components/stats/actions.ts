"use server";
import { db } from "@/db";
import { tasks, meetings, systemStatus } from "@/db/schema";
import { eq } from "drizzle-orm";

export interface StatsData {
  openTasks: number;
  highPriorityOpen: number;
  dueSoonCount: number;  // due today or overdue
  overdueCount: number;
  recentMeetings: number; // meetings in last 7 days
  lastRefresh: string | null; // ISO string or null
}

export async function getStats(): Promise<StatsData> {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  const sevenDaysAgo = new Date(today); sevenDaysAgo.setDate(today.getDate()-7);
  const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

  const allTasks = db.select().from(tasks).all() as { status: string; priority: string | null; dueDate: string | null }[];

  const openTasks = allTasks.filter(t => t.status !== 'done');
  const highPriorityOpen = openTasks.filter(t => t.priority === 'high').length;
  const overdueCount = openTasks.filter(t => t.dueDate && t.dueDate < todayStr).length;
  const dueTodayCount = openTasks.filter(t => t.dueDate === todayStr).length;
  const dueSoonCount = overdueCount + dueTodayCount;

  const recentMeetingsRows = db.select().from(meetings).all() as { date: string | null }[];
  const recentMeetings = recentMeetingsRows.filter(m => m.date && m.date.slice(0,10) >= sevenDaysAgoStr).length;

  const refreshRow = db.select().from(systemStatus).where(eq(systemStatus.key, 'last_refresh')).get() as { value: string | null } | undefined;
  const lastRefresh = refreshRow?.value ?? null;

  return {
    openTasks: openTasks.length,
    highPriorityOpen,
    dueSoonCount,
    overdueCount,
    recentMeetings,
    lastRefresh,
  };
}
