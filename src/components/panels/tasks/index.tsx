"use client";

import { useState } from "react";
import { PanelShell } from "@/components/panels/PanelShell";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Check,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  X,
  Calendar,
  Tag,
  Inbox,
  RefreshCw,
  Mail,
  MessageSquare,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  filterTasks,
  sortByPriority,
  formatDueDate,
  formatSource,
  getDueDateStatus,
} from "./utils";
import { createTask, updateTaskStatus } from "./actions";
import type { Task, TaskFilters } from "./types";

const MAX_VISIBLE = 10;

type SortColumn = "priority" | "status" | "due" | "client" | null;
type SortDir = "asc" | "desc";

const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };
const STATUS_ORDER: Record<string, number> = { todo: 0, in_progress: 1, done: 2 };

function sortTasks(
  tasks: Task[],
  column: SortColumn,
  dir: SortDir,
): Task[] {
  if (!column) return tasks;
  const sorted = [...tasks];
  const mul = dir === "asc" ? 1 : -1;
  sorted.sort((a, b) => {
    if (column === "priority") {
      const av = PRIORITY_ORDER[a.priority ?? ""] ?? 3;
      const bv = PRIORITY_ORDER[b.priority ?? ""] ?? 3;
      return (av - bv) * mul;
    }
    if (column === "status") {
      const av = STATUS_ORDER[a.status ?? ""] ?? 3;
      const bv = STATUS_ORDER[b.status ?? ""] ?? 3;
      return (av - bv) * mul;
    }
    if (column === "due") {
      const av = a.dueDate ?? "";
      const bv = b.dueDate ?? "";
      if (!av && !bv) return 0;
      if (!av) return 1 * mul;
      if (!bv) return -1 * mul;
      return av.localeCompare(bv) * mul;
    }
    if (column === "client") {
      const av = a.client ?? "";
      const bv = b.client ?? "";
      if (!av && !bv) return 0;
      if (!av) return 1 * mul;
      if (!bv) return -1 * mul;
      return av.localeCompare(bv) * mul;
    }
    return 0;
  });
  return sorted;
}

interface TasksPanelProps {
  tasks: Task[];
  loading?: boolean;
  error?: string | null;
  initialView?: string;
  initialClient?: string;
  fullPage?: boolean;
}

export function TasksPanel({
  tasks,
  loading,
  error,
  initialView,
  initialClient,
  fullPage,
}: TasksPanelProps) {
  const [filters, setFilters] = useState<TaskFilters>({
    client: initialClient ?? null,
    priority: null,
    status: null,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [localTasks, setLocalTasks] = useState(tasks);
  const [sortCol, setSortCol] = useState<SortColumn>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  function handleSort(col: SortColumn) {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  }

  const filtered = filterTasks(localTasks, filters, initialView);
  const viewSorted =
    initialView === "priority" ? sortByPriority(filtered) : filtered;
  const defaultSorted = [...viewSorted].sort((a, b) => {
    const pa = PRIORITY_ORDER[a.priority ?? ''] ?? 3;
    const pb = PRIORITY_ORDER[b.priority ?? ''] ?? 3;
    if (pa !== pb) return pa - pb;
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
  const sorted = sortCol ? sortTasks(viewSorted, sortCol, sortDir) : defaultSorted;
  const displayed = fullPage ? sorted : (expanded ? sorted : sorted.slice(0, MAX_VISIBLE));
  const hasMore = !fullPage && sorted.length > MAX_VISIBLE;

  const clients = [
    ...new Set(localTasks.map((t) => t.client).filter(Boolean)),
  ] as string[];

  async function handleMarkDone(task: Task) {
    const newStatus = task.status === "done" ? "todo" : "done";
    await updateTaskStatus(task.id, newStatus);
    if (newStatus === "done") {
      // Show the green tick briefly, then remove from the board
      setLocalTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: newStatus, updatedAt: new Date().toISOString() }
            : t,
        ),
      );
      setTimeout(() => {
        setLocalTasks((prev) => prev.filter((t) => t.id !== task.id));
      }, 500);
    } else {
      setLocalTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: newStatus, updatedAt: new Date().toISOString() }
            : t,
        ),
      );
    }
  }

  return (
    <PanelShell
      title="Tasks"
      accent="amber"
      loading={loading}
      error={error}
      fullPage={fullPage}
      actions={
        <Button
          size="xs"
          variant="outline"
          className="gap-1 text-xs"
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="w-3 h-3" />
          New Task
        </Button>
      }
    >
      {localTasks.length === 0 && !loading && !error ? (
        <p className="text-sm text-muted-foreground">No tasks found.</p>
      ) : (
        <>
          <TaskFiltersBar
            filters={filters}
            clients={clients}
            onFilterChange={setFilters}
          />
          <TaskTable
            tasks={displayed}
            onMarkDone={handleMarkDone}
            onRowClick={setDetailTask}
            sortCol={sortCol}
            sortDir={sortDir}
            onSort={handleSort}
          />
          {hasMore && (
            <button
              className="w-full mt-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded
                ? "Show less"
                : `Show ${sorted.length - MAX_VISIBLE} more`}
              <ChevronDown
                className={cn(
                  "w-3 h-3 transition-transform",
                  expanded && "rotate-180",
                )}
              />
            </button>
          )}
          {detailTask && (
            <TaskDetailDialog
              task={detailTask}
              onClose={() => setDetailTask(null)}
              onMarkDone={handleMarkDone}
            />
          )}
          {dialogOpen && (
            <CreateTaskDialog
              onClose={() => setDialogOpen(false)}
              clients={clients}
            />
          )}
        </>
      )}
    </PanelShell>
  );
}

interface TaskFiltersBarProps {
  filters: TaskFilters;
  clients: string[];
  onFilterChange: (filters: TaskFilters) => void;
}

function TaskFiltersBar({
  filters,
  clients,
  onFilterChange,
}: TaskFiltersBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 mb-3">
      <select
        aria-label="Filter by client"
        className={FILTER_SELECT_CLASS}
        value={filters.client ?? ""}
        onChange={(e) =>
          onFilterChange({ ...filters, client: e.target.value || null })
        }
      >
        <option value="">All Clients</option>
        {clients.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by priority"
        className={FILTER_SELECT_CLASS}
        value={filters.priority ?? ""}
        onChange={(e) =>
          onFilterChange({ ...filters, priority: e.target.value || null })
        }
      >
        <option value="">All Priorities</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>

      <select
        aria-label="Filter by status"
        className={FILTER_SELECT_CLASS}
        value={filters.status ?? ""}
        onChange={(e) =>
          onFilterChange({ ...filters, status: e.target.value || null })
        }
      >
        <option value="">All Statuses</option>
        <option value="todo">To do</option>
        <option value="in_progress">In Progress</option>
        <option value="done">Done</option>
      </select>
    </div>
  );
}

const PRIORITY_DOT: Record<string, string> = {
  high: "bg-coral",
  medium: "bg-amber",
  low: "bg-muted-foreground/40",
};

const RECURRENCE_LABELS: Record<string, string> = {
  weekly: "weekly",
  biweekly: "biweekly",
  monthly: "monthly",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

function SourceIcon({ source }: { source: Task["source"] }) {
  const label = formatSource(source);
  if (source === "meeting") return <MessageSquare className="w-4 h-4 text-muted-foreground" aria-label={label} />;
  if (source?.startsWith("email")) return <Mail className="w-4 h-4 text-muted-foreground" aria-label={label} />;
  return <FileText className="w-4 h-4 text-muted-foreground" aria-label={label} />;
}

interface TaskTableProps {
  tasks: Task[];
  onMarkDone: (task: Task) => void;
  onRowClick: (task: Task) => void;
  sortCol: SortColumn;
  sortDir: SortDir;
  onSort: (col: SortColumn) => void;
}

function SortHeader({
  label,
  col,
  activeCol,
  activeDir,
  onSort,
}: {
  label: string;
  col: SortColumn;
  activeCol: SortColumn;
  activeDir: SortDir;
  onSort: (col: SortColumn) => void;
}) {
  const isActive = activeCol === col;
  return (
    <th className="pb-2 pr-3 font-medium">
      <button
        className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
        onClick={(e) => {
          e.stopPropagation();
          onSort(col);
        }}
      >
        {label}
        {isActive ? (
          activeDir === "asc" ? (
            <ChevronUp className="w-3 h-3" />
          ) : (
            <ChevronDown className="w-3 h-3" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-30" />
        )}
      </button>
    </th>
  );
}

function TaskTable({
  tasks,
  onMarkDone,
  onRowClick,
  sortCol,
  sortDir,
  onSort,
}: TaskTableProps) {
  return (
    <div className="overflow-x-auto -mx-4">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-muted-foreground border-b border-border">
            <th className="pb-2 pl-4 pr-3 w-10 font-medium" />
            <th className="pb-2 pr-3 font-medium">Title</th>
            <SortHeader label="Client" col="client" activeCol={sortCol} activeDir={sortDir} onSort={onSort} />
            <SortHeader label="Priority" col="priority" activeCol={sortCol} activeDir={sortDir} onSort={onSort} />
            <SortHeader label="Status" col="status" activeCol={sortCol} activeDir={sortDir} onSort={onSort} />
            <SortHeader label="Due" col="due" activeCol={sortCol} activeDir={sortDir} onSort={onSort} />
            <th className="pb-2 pr-4 font-medium">Source</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr
              key={task.id}
              className="border-b border-border/50 last:border-0 hover:bg-accent/30 transition-colors cursor-pointer group"
              onClick={() => onRowClick(task)}
            >
              <td className="py-2 pl-4 pr-3">
                <button
                  aria-label={
                    task.status === "done" ? "Mark as to do" : "Mark as done"
                  }
                  className={cn(
                    "w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors shrink-0",
                    task.status === "done"
                      ? "bg-emerald border-emerald text-primary-foreground"
                      : "border-white/40 bg-white/8 hover:border-white/70 text-transparent hover:text-white/60",
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkDone(task);
                  }}
                >
                  <Check className="w-3 h-3" />
                </button>
              </td>
              <td
                className={cn(
                  "py-2 pr-3 font-medium",
                  task.status === "done"
                    ? "text-muted-foreground line-through"
                    : "text-foreground",
                )}
              >
                <span className="flex items-center gap-1.5 flex-wrap">
                  {task.title}
                  {task.recurrence && task.recurrence !== "none" && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1 py-0.5 rounded bg-primary/10 text-primary shrink-0 no-underline">
                      <RefreshCw className="w-2.5 h-2.5" />
                      {RECURRENCE_LABELS[task.recurrence]}
                    </span>
                  )}
                </span>
              </td>
              <td className="py-2 pr-3 text-muted-foreground">
                {task.client ?? "\u2014"}
              </td>
              <td className="py-2 pr-3">
                {task.priority ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        PRIORITY_DOT[task.priority],
                      )}
                    />
                    <span className="capitalize">{task.priority}</span>
                  </span>
                ) : (
                  "\u2014"
                )}
              </td>
              <td className="py-2 pr-3">
                {task.status ? (
                  <span
                    className={cn(
                      "font-mono text-[11px]",
                      STATUS_COLORS[task.status],
                    )}
                  >
                    {STATUS_LABELS[task.status] ?? task.status}
                  </span>
                ) : (
                  "\u2014"
                )}
              </td>
              <td className="py-2 pr-3 font-mono">
                {(() => {
                  const status = getDueDateStatus(task.dueDate);
                  const cls = status === 'overdue' ? 'text-coral' : status === 'today' ? 'text-amber' : 'text-muted-foreground';
                  return <span className={cls}>{formatDueDate(task.dueDate)}</span>;
                })()}
              </td>
              <td className="py-2 pr-4">
                <SourceIcon source={task.source} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Task Detail Dialog ──

interface TaskDetailDialogProps {
  task: Task;
  onClose: () => void;
  onMarkDone: (task: Task) => void;
}

function TaskDetailDialog({ task, onClose, onMarkDone }: TaskDetailDialogProps) {
  const sourceLabel = formatSource(task.source);
  const sourceIcon =
    task.source === "meeting"
      ? "From meeting transcript"
      : task.source?.startsWith("email")
        ? "Extracted from email"
        : "Manually created";

  return (
    <div
      role="dialog"
      aria-label="Task details"
      className="fixed inset-0 z-50 flex items-center justify-center"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-50 w-full max-w-lg rounded-xl bg-card border border-border overflow-hidden">
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded",
                    task.status === "done"
                      ? "bg-emerald/10 text-emerald"
                      : task.status === "in_progress"
                        ? "bg-amber/10 text-amber"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {STATUS_LABELS[task.status ?? "todo"]}
                </span>
                {task.client && (
                  <span className="text-[10px] font-mono text-primary">
                    {task.client}
                  </span>
                )}
              </div>
              <h2 className="text-base font-semibold leading-snug">
                {task.title}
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
        </div>

        {task.description && (
          <div className="px-5 pb-4">
            <div className="rounded-lg bg-secondary/50 border border-border/50 px-3.5 py-3">
              <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1.5">
                Context
              </p>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {task.description}
              </p>
            </div>
          </div>
        )}

        <div className="px-5 pb-4 grid grid-cols-2 gap-3">
          <DetailField
            icon={<Tag className="w-3.5 h-3.5" />}
            label="Priority"
          >
            {task.priority ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    PRIORITY_DOT[task.priority],
                  )}
                />
                <span className="capitalize">{task.priority}</span>
              </span>
            ) : (
              "None"
            )}
          </DetailField>
          <DetailField
            icon={<Calendar className="w-3.5 h-3.5" />}
            label="Due date"
            value={formatDueDate(task.dueDate)}
          />
          {task.recurrence && task.recurrence !== "none" && (
            <DetailField
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              label="Repeats"
              value={
                task.recurrenceDayOfWeek !== null &&
                task.recurrenceDayOfWeek !== undefined
                  ? `${RECURRENCE_LABELS[task.recurrence]} on ${DAY_NAMES[task.recurrenceDayOfWeek]}s`
                  : RECURRENCE_LABELS[task.recurrence]
              }
            />
          )}
          <DetailField
            icon={<Inbox className="w-3.5 h-3.5" />}
            label="Source"
            value={`${sourceLabel} \u2014 ${sourceIcon}`}
          />
          {task.createdAt && (
            <DetailField
              icon={<Calendar className="w-3.5 h-3.5" />}
              label="Created"
              value={new Date(task.createdAt).toLocaleDateString()}
            />
          )}
        </div>

        <div className="px-5 py-3 border-t border-border flex justify-end gap-2 bg-secondary/30">
          {task.status !== "done" ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                onMarkDone(task);
                onClose();
              }}
            >
              <Check className="w-3.5 h-3.5" />
              Mark as done
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                onMarkDone(task);
                onClose();
              }}
            >
              Reopen task
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailField({
  icon,
  label,
  value,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <span className="text-muted-foreground mt-0.5 shrink-0">{icon}</span>
      <div>
        <p className="text-muted-foreground">{label}</p>
        <p className="text-foreground font-medium mt-0.5">
          {children ?? value}
        </p>
      </div>
    </div>
  );
}

// ── Create Task Dialog ──

const FILTER_SELECT_CLASS =
  "h-8 rounded-md border border-border bg-secondary px-2.5 text-[13px] text-foreground cursor-pointer";
const FORM_SELECT_CLASS =
  "mt-1 w-full h-8 rounded-md border border-border bg-secondary px-2 text-sm text-foreground";
const FORM_INPUT_CLASS =
  "mt-1 w-full rounded-md border border-border bg-secondary px-3 py-1.5 text-sm text-foreground";

interface CreateTaskDialogProps {
  onClose: () => void;
  clients: string[];
}

function CreateTaskDialog({ onClose, clients }: CreateTaskDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [recurrence, setRecurrence] = useState<
    "none" | "weekly" | "biweekly" | "monthly"
  >("none");
  const [recurrenceDayOfWeek, setRecurrenceDayOfWeek] = useState<number>(1); // Monday default

  const showDayPicker = recurrence === "weekly" || recurrence === "biweekly";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const form = new FormData(e.currentTarget);
    try {
      await createTask({
        title: form.get("title") as string,
        description: (form.get("description") as string) || undefined,
        client: (form.get("client") as string) || undefined,
        priority:
          (form.get("priority") as "high" | "medium" | "low") || undefined,
        status:
          (form.get("status") as "todo" | "in_progress" | "done") || undefined,
        source:
          (form.get("source") as
            | "email_inbox_1"
            | "email_inbox_2"
            | "meeting"
            | "manual") || undefined,
        dueDate: (form.get("dueDate") as string) || undefined,
        recurrence,
        recurrenceDayOfWeek: showDayPicker ? recurrenceDayOfWeek : undefined,
      });
      onClose();
    } catch {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Create Task"
      className="fixed inset-0 z-50 flex items-center justify-center"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-50 w-full max-w-md rounded-xl bg-card border border-border p-5 max-h-[90vh] overflow-y-auto">
        <h2 className="text-sm font-semibold mb-4">Create Task</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="task-title" className="text-xs font-medium">
              Title
            </label>
            <input
              id="task-title"
              name="title"
              required
              className={FORM_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="task-description" className="text-xs font-medium">
              Description
            </label>
            <textarea
              id="task-description"
              name="description"
              rows={2}
              className={FORM_INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-client" className="text-xs font-medium">
                Client
              </label>
              <select
                id="task-client"
                name="client"
                className={FORM_SELECT_CLASS}
              >
                <option value="">None</option>
                {clients.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="task-priority" className="text-xs font-medium">
                Priority
              </label>
              <select
                id="task-priority"
                name="priority"
                className={FORM_SELECT_CLASS}
              >
                <option value="">None</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label htmlFor="task-status" className="text-xs font-medium">
                Status
              </label>
              <select
                id="task-status"
                name="status"
                className={FORM_SELECT_CLASS}
              >
                <option value="todo">To do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div>
              <label htmlFor="task-source" className="text-xs font-medium">
                Source
              </label>
              <select
                id="task-source"
                name="source"
                className={FORM_SELECT_CLASS}
              >
                <option value="manual">Manual</option>
                <option value="email_inbox_1">Email 1</option>
                <option value="email_inbox_2">Email 2</option>
                <option value="meeting">Meeting</option>
              </select>
            </div>
          </div>

          {/* Recurrence */}
          <div>
            <label htmlFor="task-recurrence" className="text-xs font-medium">
              Repeats
            </label>
            <select
              id="task-recurrence"
              className={FORM_SELECT_CLASS}
              value={recurrence}
              onChange={(e) =>
                setRecurrence(
                  e.target.value as "none" | "weekly" | "biweekly" | "monthly",
                )
              }
            >
              <option value="none">Does not repeat</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly (every 2 weeks)</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>

          {/* Day-of-week picker for weekly / biweekly */}
          {showDayPicker && (
            <div>
              <p className="text-xs font-medium mb-1.5">Day of week</p>
              <div className="flex gap-1">
                {DAY_NAMES.map((day, i) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setRecurrenceDayOfWeek(i)}
                    className={cn(
                      "flex-1 py-1 rounded text-[11px] font-mono transition-colors border",
                      recurrenceDayOfWeek === i
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
                    )}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="task-due-date" className="text-xs font-medium">
              Due Date{showDayPicker && " (optional — auto-set from day above)"}
            </label>
            <input
              id="task-due-date"
              name="dueDate"
              type="date"
              className={FORM_INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Creating..." : "Create"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
