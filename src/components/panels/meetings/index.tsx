"use client";

import { useState } from "react";
import { PanelShell } from "@/components/panels/PanelShell";
import {
  ChevronDown,
  Users,
  Calendar,
  X,
  Check,
  CheckSquare,
} from "lucide-react";
import { updateTaskStatus } from "@/components/panels/tasks/actions";
import { cn } from "@/lib/utils";
import {
  filterMeetings,
  sortByDate,
  parseAttendees,
  formatMeetingDate,
} from "./utils";
import type { Meeting } from "./types";
import type { Task } from "@/components/panels/tasks/types";
import type { CalendarEventRow } from "@/components/panels/calendar/actions";

const MAX_VISIBLE = 10;

interface MeetingsPanelProps {
  meetings: Meeting[];
  tasks: Task[];
  calendarEvents?: CalendarEventRow[];
  loading?: boolean;
  error?: string | null;
  initialView?: string;
  initialClient?: string;
  fullPage?: boolean;
}

export function MeetingsPanel({
  meetings,
  tasks,
  calendarEvents,
  loading,
  error,
  initialView,
  initialClient,
  fullPage,
}: MeetingsPanelProps) {
  const [listExpanded, setListExpanded] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const filtered = filterMeetings(meetings, {
    client: initialClient,
    view: initialView,
  });
  const sorted = sortByDate(filtered);
  const displayed = fullPage ? sorted : (listExpanded ? sorted : sorted.slice(0, MAX_VISIBLE));
  const hasMore = !fullPage && sorted.length > MAX_VISIBLE;

  function getTasksForMeeting(meeting: Meeting): Task[] {
    if (!meeting.transcriptPath) return [];
    return tasks.filter(
      (t) => t.source === "meeting" && t.sourceRef === meeting.transcriptPath,
    );
  }

  return (
    <PanelShell
      title="Meetings"
      accent="emerald"
      loading={loading}
      error={error}
      fullPage={fullPage}
    >
      <TodaysSchedule events={calendarEvents ?? []} />
      <hr className="border-border/50 my-3" />
      {meetings.length === 0 && !loading && !error ? (
        <p className="text-sm text-muted-foreground">No meetings found.</p>
      ) : sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No meetings match the current filters.
        </p>
      ) : (
        <>
          <div className="space-y-1.5">
            {displayed.map((meeting) => (
              <MeetingCard
                key={meeting.id}
                meeting={meeting}
                taskCount={getTasksForMeeting(meeting).length}
                onClick={() => setSelectedMeeting(meeting)}
              />
            ))}
          </div>
          {hasMore && (
            <button
              className="w-full mt-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1"
              onClick={() => setListExpanded(!listExpanded)}
            >
              {listExpanded
                ? "Show less"
                : `Show ${sorted.length - MAX_VISIBLE} more`}
              <ChevronDown
                className={cn(
                  "w-3 h-3 transition-transform",
                  listExpanded && "rotate-180",
                )}
              />
            </button>
          )}
          {selectedMeeting && (
            <MeetingDetailDialog
              meeting={selectedMeeting}
              tasks={getTasksForMeeting(selectedMeeting)}
              onClose={() => setSelectedMeeting(null)}
            />
          )}
        </>
      )}
    </PanelShell>
  );
}

// ── Today's Schedule ──

function formatEventTime(iso: string): string {
  const d = new Date(iso);
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? "PM" : "AM";
  const h = hours % 12 || 12;
  const m = minutes.toString().padStart(2, "0");
  return `${h}:${m} ${ampm}`;
}

function formatDuration(startIso: string, endIso: string): string {
  const diffMs = new Date(endIso).getTime() - new Date(startIso).getTime();
  const totalMinutes = Math.round(diffMs / 60000);
  if (totalMinutes <= 0) return "";
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

function isHappeningNow(startIso: string, endIso: string): boolean {
  const now = Date.now();
  return now >= new Date(startIso).getTime() && now < new Date(endIso).getTime();
}

function isTomorrow(startIso: string): boolean {
  const eventDate = new Date(startIso);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return (
    eventDate.getFullYear() === tomorrow.getFullYear() &&
    eventDate.getMonth() === tomorrow.getMonth() &&
    eventDate.getDate() === tomorrow.getDate()
  );
}

interface TodaysScheduleProps {
  events: CalendarEventRow[];
}

function TodaysSchedule({ events }: TodaysScheduleProps) {
  const todayEvents = events.filter(
    (e) => e.startTime && !isTomorrow(e.startTime)
  );
  const tomorrowEvents = events.filter(
    (e) => e.startTime && isTomorrow(e.startTime)
  );

  return (
    <div>
      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-2">
        Today&apos;s Schedule
      </p>
      {todayEvents.length === 0 && tomorrowEvents.length === 0 ? (
        <p className="text-xs text-muted-foreground">No events today.</p>
      ) : (
        <div className="space-y-1">
          {todayEvents.map((ev) => {
            const now = ev.startTime && ev.endTime && isHappeningNow(ev.startTime, ev.endTime);
            const duration =
              ev.startTime && ev.endTime
                ? formatDuration(ev.startTime, ev.endTime)
                : "";
            return (
              <div
                key={ev.id}
                className={cn(
                  "rounded px-2 py-1.5 text-xs flex items-baseline gap-2",
                  now
                    ? "bg-primary/10 border-l-2 border-primary"
                    : "border-l-2 border-transparent"
                )}
              >
                <span className="font-mono text-muted-foreground shrink-0">
                  {ev.startTime ? formatEventTime(ev.startTime) : ""}
                </span>
                <span className="flex-1 font-medium truncate">{ev.title ?? "(No title)"}</span>
                {duration && (
                  <span className="text-muted-foreground/70 shrink-0">{duration}</span>
                )}
              </div>
            );
          })}
          {tomorrowEvents.length > 0 && (
            <>
              <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider mt-2 mb-1">
                Tomorrow
              </p>
              {tomorrowEvents.map((ev) => {
                const duration =
                  ev.startTime && ev.endTime
                    ? formatDuration(ev.startTime, ev.endTime)
                    : "";
                return (
                  <div
                    key={ev.id}
                    className="rounded px-2 py-1.5 text-xs flex items-baseline gap-2 border-l-2 border-transparent opacity-70"
                  >
                    <span className="font-mono text-muted-foreground shrink-0">
                      {ev.startTime ? formatEventTime(ev.startTime) : ""}
                    </span>
                    <span className="flex-1 font-medium truncate">{ev.title ?? "(No title)"}</span>
                    {duration && (
                      <span className="text-muted-foreground/70 shrink-0">{duration}</span>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Meeting Cards ──

interface MeetingCardProps {
  meeting: Meeting;
  taskCount: number;
  onClick: () => void;
}

function MeetingCard({ meeting, taskCount, onClick }: MeetingCardProps) {
  const attendees = parseAttendees(meeting.attendees);

  return (
    <button
      className="w-full text-left rounded-lg border border-border/50 p-3 hover:border-border hover:bg-accent/20 transition-colors cursor-pointer"
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-medium">{meeting.title}</h3>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-mono">
              <Calendar className="w-3 h-3" />
              {formatMeetingDate(meeting.date)}
            </span>
            {meeting.client && (
              <>
                <span className="text-border">&middot;</span>
                <span className="text-primary font-medium">
                  {meeting.client}
                </span>
              </>
            )}
          </div>
        </div>
        {taskCount > 0 && (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber/10 text-amber shrink-0">
            <CheckSquare className="w-3 h-3" />
            {taskCount} task{taskCount !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {attendees.length > 0 && (
        <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
          <Users className="w-3 h-3 shrink-0" />
          <span className="truncate">{attendees.join(", ")}</span>
        </div>
      )}

      {meeting.summary && (
        <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed line-clamp-3">
          {meeting.summary}
        </p>
      )}
    </button>
  );
}

// ── Meeting Detail Dialog ──

interface MeetingDetailDialogProps {
  meeting: Meeting;
  tasks: Task[];
  onClose: () => void;
}

const PRIORITY_DOT: Record<string, string> = {
  high: "bg-coral",
  medium: "bg-amber",
  low: "bg-muted-foreground/40",
};

const STATUS_LABELS: Record<string, string> = {
  todo: "To do",
  in_progress: "In Progress",
  done: "Done",
};

const STATUS_COLORS: Record<string, string> = {
  todo: "text-muted-foreground",
  in_progress: "text-amber",
  done: "text-emerald",
};

function MeetingDetailDialog({
  meeting,
  tasks: initialTasks,
  onClose,
}: MeetingDetailDialogProps) {
  const [localTasks, setLocalTasks] = useState<Task[]>(initialTasks);
  const attendees = parseAttendees(meeting.attendees);

  async function handleToggle(taskId: number) {
    const task = localTasks.find((t) => t.id === taskId);
    if (!task) return;
    const nextStatus = task.status === "done" ? "todo" : "done";
    // Optimistic update
    setLocalTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
    );
    try {
      await updateTaskStatus(taskId, nextStatus);
    } catch {
      // Revert on failure
      setLocalTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: task.status } : t)),
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Meeting details"
      className="fixed inset-0 z-50 flex items-center justify-center"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-50 w-full max-w-lg max-h-[80vh] rounded-xl bg-card border border-border overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                {meeting.client && (
                  <span className="text-[10px] font-mono text-primary">
                    {meeting.client}
                  </span>
                )}
                <span className="text-[10px] font-mono text-muted-foreground">
                  {formatMeetingDate(meeting.date)}
                </span>
              </div>
              <h2 className="text-base font-semibold leading-snug">
                {meeting.title}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {attendees.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{attendees.join(", ")}</span>
            </div>
          )}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-auto px-5 pb-5">
          {/* Summary */}
          {meeting.summary && (
            <div className="rounded-lg bg-secondary/50 border border-border/50 px-3.5 py-3 mb-4">
              <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1.5">
                Summary
              </p>
              <p className="text-[13px] text-foreground/90 leading-relaxed">
                {meeting.summary}
              </p>
            </div>
          )}

          {/* Tasks from this meeting */}
          {localTasks.length > 0 ? (
            <div>
              <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-2">
                Tasks from this meeting ({localTasks.length})
              </p>
              <div className="space-y-1.5">
                {localTasks.map((task) => (
                  <MeetingTaskRow
                    key={task.id}
                    task={task}
                    onToggle={handleToggle}
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No tasks extracted from this meeting.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function MeetingTaskRow({
  task,
  onToggle,
}: {
  task: Task;
  onToggle: (id: number) => void;
}) {
  return (
    <div className="rounded-lg border border-border/50 p-2.5 hover:border-border transition-colors">
      <div className="flex items-start gap-2">
        <button
          type="button"
          aria-label={task.status === "done" ? "Mark as to do" : "Mark as done"}
          onClick={() => onToggle(task.id)}
          className={cn(
            "w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 transition-colors cursor-pointer",
            task.status === "done"
              ? "bg-emerald border-emerald text-primary-foreground"
              : "border-border hover:border-emerald",
          )}
        >
          {task.status === "done" && <Check className="w-3 h-3" />}
        </button>
        <div className="flex-1 min-w-0">
          <p
            className={cn(
              "text-[13px] font-medium",
              task.status === "done" && "line-through text-muted-foreground",
            )}
          >
            {task.title}
          </p>
          <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
            {task.priority && (
              <span className="inline-flex items-center gap-1">
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    PRIORITY_DOT[task.priority],
                  )}
                />
                <span className="capitalize">{task.priority}</span>
              </span>
            )}
            {task.status && (
              <>
                <span className="text-border">&middot;</span>
                <span
                  className={cn("font-mono", STATUS_COLORS[task.status])}
                >
                  {STATUS_LABELS[task.status]}
                </span>
              </>
            )}
          </div>
          {task.description && (
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
              {task.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
