import { TasksPanel } from "@/components/panels/tasks";
import { getTasks } from "@/components/panels/tasks/actions";
import type { Task } from "@/components/panels/tasks/types";
import { NewsFeedPanel } from "@/components/panels/news-feed";
import { getNewsItems } from "@/components/panels/news-feed/actions";
import type { NewsItem } from "@/components/panels/news-feed/types";
import { MeetingsPanel } from "@/components/panels/meetings";
import { getMeetings } from "@/components/panels/meetings/actions";
import type { Meeting } from "@/components/panels/meetings/types";
import { WorkloadPanel } from "@/components/panels/workload";
import { NotesPanel } from "@/components/panels/notes";
import { getNotes } from "@/components/panels/notes/actions";
import type { Note } from "@/components/panels/notes/types";
import { OverviewStats } from "@/components/stats/OverviewStats";
import { DailyBriefing } from "@/components/DailyBriefing";
import { db } from "@/db";
import { systemStatus } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ClientProfileCards } from "@/components/panels/client-profiles";
import { getClientProfiles } from "@/components/panels/client-profiles/actions";
import type { ClientProfileWithStats } from "@/components/panels/client-profiles/actions";
import { getCalendarEvents } from "@/components/panels/calendar/actions";
import type { CalendarEventRow } from "@/components/panels/calendar/actions";

interface DashboardPageProps {
  searchParams: Promise<{ view?: string; client?: string }>;
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const { view, client } = await searchParams;

  let tasks: Task[] = [];
  let tasksError: string | null = null;
  try {
    tasks = await getTasks();
  } catch {
    tasks = [];
    tasksError = "Could not load tasks from database";
  }

  let newsItems: NewsItem[] = [];
  let newsError: string | null = null;
  try {
    newsItems = await getNewsItems();
  } catch {
    newsItems = [];
    newsError = "Could not load news from database";
  }

  let meetingsData: Meeting[] = [];
  let meetingsError: string | null = null;
  try {
    meetingsData = await getMeetings();
  } catch {
    meetingsData = [];
    meetingsError = "Could not load meetings from database";
  }

  let notesData: Note[] = [];
  let notesError: string | null = null;
  try {
    notesData = await getNotes();
  } catch {
    notesData = [];
    notesError = "Could not load notes from database";
  }

  let clientProfilesData: ClientProfileWithStats[] = [];
  if (view === "client") {
    try {
      clientProfilesData = await getClientProfiles();
    } catch {
      clientProfilesData = [];
    }
  }

  let calendarEventsData: CalendarEventRow[] = [];
  try {
    calendarEventsData = await getCalendarEvents();
  } catch {
    calendarEventsData = [];
  }

  const greeting = getGreeting();
  const dailyBriefing = getDailyBriefing();

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">
          {greeting}
        </h1>
        {view ? (
          <p className="text-sm text-muted-foreground mt-0.5">
            {`Viewing by ${view}${client ? ` — ${client}` : ""}`}
          </p>
        ) : dailyBriefing ? (
          <DailyBriefing text={dailyBriefing} />
        ) : (
          <p className="text-sm text-muted-foreground mt-0.5">
            {"Here\u2019s what\u2019s happening across your projects."}
          </p>
        )}
      </header>

      <OverviewStats />

      {view === "client" && clientProfilesData.length > 0 && (
        <ClientProfileCards profiles={clientProfilesData} />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <div id="tasks" className="lg:col-span-2 xl:col-span-2 scroll-mt-5">
          <TasksPanel
            tasks={tasks}
            error={tasksError}
            initialView={view}
            initialClient={client}
          />
        </div>

        <div id="meetings" className="row-span-2 scroll-mt-5">
          <MeetingsPanel
            meetings={meetingsData}
            tasks={tasks}
            calendarEvents={calendarEventsData}
            error={meetingsError}
            initialView={view}
            initialClient={client}
          />
        </div>

        <div id="news" className="scroll-mt-5">
          <NewsFeedPanel items={newsItems} error={newsError} initialView={view} />
        </div>

        <div id="workload" className="scroll-mt-5">
          <WorkloadPanel
            tasks={tasks}
            error={tasksError}
            initialClient={client}
          />
        </div>

        <div id="notes" className="lg:col-span-2 xl:col-span-3 scroll-mt-5">
          <NotesPanel notes={notesData} error={notesError} />
        </div>
      </div>
    </div>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getDailyBriefing(): string | null {
  try {
    const row = db.select().from(systemStatus).where(eq(systemStatus.key, "daily_briefing")).get() as { value: string | null } | undefined;
    return row?.value ?? null;
  } catch {
    return null;
  }
}
