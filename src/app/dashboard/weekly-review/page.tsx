import { db } from "@/db";
import { tasks, meetings } from "@/db/schema";
import { Mail, Video, PenLine } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Week helpers ──────────────────────────────────────────────────────────────

function getWeekBounds(date: Date) {
  const day = date.getDay(); // 0=Sun, 1=Mon...
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMon);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { monday, sunday };
}

function toDateOnly(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDateRange(monday: Date, sunday: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  const start = monday.toLocaleDateString("en-US", opts);
  const end = sunday.toLocaleDateString("en-US", { ...opts, year: "numeric" });
  return `${start} – ${end}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ── Source icon ───────────────────────────────────────────────────────────────

function SourceIcon({ source }: { source: string | null }) {
  if (source === "email_inbox_1" || source === "email_inbox_2") {
    return <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />;
  }
  if (source === "meeting") {
    return <Video className="w-3.5 h-3.5 text-muted-foreground shrink-0" />;
  }
  return <PenLine className="w-3.5 h-3.5 text-muted-foreground shrink-0" />;
}

// ── Priority dot ──────────────────────────────────────────────────────────────

function PriorityDot({ priority }: { priority: string | null }) {
  const color =
    priority === "high"
      ? "bg-coral"
      : priority === "medium"
        ? "bg-amber"
        : "bg-emerald";
  return <span className={cn("w-2 h-2 rounded-full shrink-0", color)} />;
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function WeeklyReviewPage() {
  const now = new Date();
  const { monday, sunday } = getWeekBounds(now);
  const { monday: nextMonday, sunday: nextSunday } = getWeekBounds(
    new Date(sunday.getTime() + 1),
  );

  const mondayStr = toDateOnly(monday);
  const sundayStr = toDateOnly(sunday);
  const nextMondayStr = toDateOnly(nextMonday);
  const nextSundayStr = toDateOnly(nextSunday);
  const todayStr = toDateOnly(now);

  // ── Fetch all data ──
  type TaskRow = typeof tasks.$inferSelect;
  type MeetingRow = typeof meetings.$inferSelect;

  let allTasks: TaskRow[] = [];
  let allMeetings: MeetingRow[] = [];

  try {
    [allTasks, allMeetings] = await Promise.all([
      db.select().from(tasks).all() as TaskRow[],
      db.select().from(meetings).all() as MeetingRow[],
    ]);
  } catch {
    // fallback to empty arrays
  }

  // ── Section 1: Stats ──
  const completedThisWeek = allTasks.filter((t) => {
    if (t.status !== "done") return false;
    if (!t.updatedAt) return false;
    const d = toDateOnly(new Date(t.updatedAt));
    return d >= mondayStr && d <= sundayStr;
  });

  const createdThisWeek = allTasks.filter((t) => {
    if (!t.createdAt) return false;
    const d = toDateOnly(new Date(t.createdAt));
    return d >= mondayStr && d <= sundayStr;
  });

  const netChange = completedThisWeek.length - createdThisWeek.length;

  // ── Section 2: Completed tasks grouped by client ──
  const completedGrouped: Record<string, TaskRow[]> = {};
  for (const t of completedThisWeek) {
    const key = t.client ?? "Other";
    if (!completedGrouped[key]) completedGrouped[key] = [];
    completedGrouped[key].push(t);
  }

  // ── Section 3: Carried over ──
  const carriedOver = allTasks.filter((t) => {
    if (t.status !== "todo" && t.status !== "in_progress") return false;
    if (!t.createdAt) return false;
    return toDateOnly(new Date(t.createdAt)) < mondayStr;
  });

  // ── Section 4: Meetings this week ──
  const meetingsThisWeek = allMeetings.filter((m) => {
    if (!m.date) return false;
    const d = m.date.slice(0, 10);
    return d >= mondayStr && d <= sundayStr;
  });

  // ── Section 5: Next week preview ──
  const nextWeekTasks = allTasks.filter((t) => {
    if (!t.dueDate) return false;
    const d = t.dueDate.slice(0, 10);
    return d >= nextMondayStr && d <= nextSundayStr;
  });

  const nextWeekGrouped: Record<string, TaskRow[]> = {};
  for (const t of nextWeekTasks) {
    const d = t.dueDate!.slice(0, 10);
    if (!nextWeekGrouped[d]) nextWeekGrouped[d] = [];
    nextWeekGrouped[d].push(t);
  }
  const nextWeekDates = Object.keys(nextWeekGrouped).sort();

  return (
    <div className="space-y-8">
      {/* Header */}
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Weekly Review</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {formatDateRange(monday, sunday)}
        </p>
      </header>

      {/* Section 1: Week at a glance */}
      <section>
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Week at a Glance
        </h2>
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-lg border border-border bg-secondary p-4 text-center">
            <p className="text-3xl font-bold text-foreground">
              {completedThisWeek.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Completed</p>
          </div>
          <div className="rounded-lg border border-border bg-secondary p-4 text-center">
            <p className="text-3xl font-bold text-foreground">
              {createdThisWeek.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Created</p>
          </div>
          <div className="rounded-lg border border-border bg-secondary p-4 text-center">
            <p
              className={cn(
                "text-3xl font-bold",
                netChange > 0
                  ? "text-emerald"
                  : netChange < 0
                    ? "text-amber"
                    : "text-muted-foreground",
              )}
            >
              {netChange > 0 ? `+${netChange}` : netChange}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Net Change</p>
          </div>
        </div>
      </section>

      {/* Section 2: Completed tasks */}
      <section>
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Completed This Week
        </h2>
        {completedThisWeek.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No tasks completed this week.
          </p>
        ) : (
          <div className="space-y-4">
            {Object.entries(completedGrouped).map(([client, clientTasks]) => (
              <div key={client}>
                <p className="text-xs font-semibold text-muted-foreground mb-2">
                  {client}
                </p>
                <div className="rounded-lg border border-border bg-secondary divide-y divide-border">
                  {clientTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-3 px-4 py-2.5"
                    >
                      <SourceIcon source={t.source} />
                      <span className="flex-1 text-sm text-foreground">
                        {t.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(t.updatedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Carried over (hidden when empty) */}
      {carriedOver.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Carried Over from Previous Weeks
          </h2>
          <div className="rounded-lg border border-border bg-secondary divide-y divide-border">
            {carriedOver.map((t) => {
              const dueStr = t.dueDate ? t.dueDate.slice(0, 10) : null;
              const isOverdue = dueStr && dueStr < todayStr;
              const isToday = dueStr === todayStr;
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  <PriorityDot priority={t.priority} />
                  <span className="flex-1 text-sm text-foreground">
                    {t.title}
                  </span>
                  {dueStr && (
                    <span
                      className={cn(
                        "text-xs font-mono",
                        isOverdue
                          ? "text-coral"
                          : isToday
                            ? "text-amber"
                            : "text-muted-foreground",
                      )}
                    >
                      {formatDate(t.dueDate)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 4: Meetings this week */}
      <section>
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Meetings This Week
        </h2>
        {meetingsThisWeek.length === 0 ? (
          <p className="text-sm text-muted-foreground">No meetings this week.</p>
        ) : (
          <div className="rounded-lg border border-border bg-secondary divide-y divide-border">
            {meetingsThisWeek.map((m) => (
              <div key={m.id} className="px-4 py-3 space-y-1">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-foreground">
                    {m.title}
                  </span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {formatDate(m.date)}
                  </span>
                </div>
                {m.attendees && (
                  <p className="text-xs text-muted-foreground">{m.attendees}</p>
                )}
                {m.summary && (
                  <p className="text-xs text-muted-foreground">
                    {m.summary.slice(0, 150)}
                    {m.summary.length > 150 ? "…" : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 5: Next week preview */}
      <section>
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Next Week Preview
        </h2>
        {nextWeekTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tasks due next week.</p>
        ) : (
          <div className="space-y-3">
            {nextWeekDates.map((dateStr) => (
              <div key={dateStr}>
                <p className="text-xs font-semibold text-muted-foreground mb-2">
                  {formatDate(dateStr)}
                </p>
                <div className="rounded-lg border border-border bg-secondary divide-y divide-border">
                  {nextWeekGrouped[dateStr].map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-3 px-4 py-2.5"
                    >
                      <PriorityDot priority={t.priority} />
                      <span className="text-sm text-foreground">{t.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
