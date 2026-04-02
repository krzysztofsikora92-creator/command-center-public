"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { PanelShell } from "@/components/panels/PanelShell";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronRight,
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
import { createTask, updateTaskStatus, getEmailMetadata } from "./actions";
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

// ── Client inference ──

const CLIENT_KEYWORDS: Record<string, string[]> = {
  // Add your own client keyword lists here for quick-capture client inference
  // 'Client A': ['clienta', 'sarah', 'james'],
  'Tech To The Rescue': ['tttr', 'tech to the rescue', 'ana', 'carol', 'angie'],
};

function inferClient(title: string): string | null {
  const lower = title.toLowerCase();
  for (const [client, keywords] of Object.entries(CLIENT_KEYWORDS)) {
    if (keywords.some(kw => lower.includes(kw))) return client;
  }
  return null;
}

// ── Date extraction ──

function extractDueDate(title: string): string | null {
  const today = new Date();
  const lower = title.toLowerCase();

  if (/by tomorrow/.test(lower)) {
    const d = new Date(today); d.setDate(today.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  if (/by (end of week|eow|eod)/.test(lower)) {
    const d = new Date(today);
    const day = d.getDay();
    d.setDate(d.getDate() + (5 - day + 7) % 7 || 7);
    return d.toISOString().slice(0, 10);
  }
  const dayMatch = lower.match(/by (monday|tuesday|wednesday|thursday|friday|saturday|sunday)/);
  if (dayMatch) {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const target = days.indexOf(dayMatch[1]);
    const current = today.getDay();
    const diff = (target - current + 7) % 7 || 7;
    const d = new Date(today); d.setDate(today.getDate() + diff);
    return d.toISOString().slice(0, 10);
  }
  const monthMatch = lower.match(/due (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})/);
  if (monthMatch) {
    const months: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
    const year = today.getFullYear();
    const d = new Date(year, months[monthMatch[1]], parseInt(monthMatch[2]));
    return d.toISOString().slice(0, 10);
  }
  const isoMatch = title.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  return null;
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
  const [emailMeta, setEmailMeta] = useState<Awaited<ReturnType<typeof getEmailMetadata>>>(null);
  const [expanded, setExpanded] = useState(false);
  const [localTasks, setLocalTasks] = useState(tasks);
  const [sortCol, setSortCol] = useState<SortColumn>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [showDuplicates, setShowDuplicates] = useState(false);

  // Quick capture state
  const [captureValue, setCaptureValue] = useState("");
  const [captureSubmitting, setCaptureSubmitting] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const captureRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcuts state
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showHelp, setShowHelp] = useState(false);

  function handleSort(col: SortColumn) {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  }

  const duplicateCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of localTasks) {
      if (t.duplicateOf) {
        map[t.duplicateOf] = (map[t.duplicateOf] ?? 0) + 1;
      }
    }
    return map;
  }, [localTasks]);

  const filtered = filterTasks(localTasks, filters, initialView).filter(
    (t) => showDuplicates || !t.duplicateOf,
  );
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

  async function handleQuickCapture(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const title = captureValue.trim();
    if (!title) return;

    setCaptureSubmitting(true);
    try {
      const client = inferClient(title) ?? undefined;
      const dueDate = extractDueDate(title) ?? undefined;
      const result = await createTask({
        title,
        priority: "medium",
        status: "todo",
        source: "manual",
        client,
        dueDate,
      });

      const now = new Date().toISOString();
      const newTask: Task = {
        id: result.id,
        title,
        description: null,
        client: client ?? null,
        priority: "medium",
        status: "todo",
        source: "manual",
        sourceRef: null,
        dueDate: dueDate ?? null,
        recurrence: null,
        recurrenceDayOfWeek: null,
        createdAt: now,
        updatedAt: now,
      };

      setLocalTasks((prev) => [newTask, ...prev]);
      setCaptureValue("");

      setShowToast(true);
      setTimeout(() => setShowToast(false), 2000);
    } finally {
      setCaptureSubmitting(false);
    }
  }

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isEditable =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.contentEditable === "true";

      // Allow 'n' to focus capture input even when not editable
      if (e.key === "n" && !isEditable) {
        e.preventDefault();
        captureRef.current?.focus();
        return;
      }

      if (isEditable) return;

      switch (e.key) {
        case "j":
          e.preventDefault();
          setSelectedIndex((i) => Math.min(i + 1, displayed.length - 1));
          break;
        case "k":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(i - 1, -1));
          break;
        case "Enter":
          if (selectedIndex >= 0 && displayed[selectedIndex]) {
            setDetailTask(displayed[selectedIndex]);
          }
          break;
        case "Escape":
          if (showHelp) {
            setShowHelp(false);
          } else {
            setDetailTask(null);
          }
          break;
        case "d":
          if (selectedIndex >= 0 && displayed[selectedIndex]) {
            e.preventDefault();
            handleMarkDone(displayed[selectedIndex]);
          }
          break;
        case "?":
          e.preventDefault();
          setShowHelp((v) => !v);
          break;
      }
    },

    [displayed, selectedIndex, showHelp],
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Reset selection when displayed list changes
  useEffect(() => {
    setSelectedIndex(-1);
  }, [filters, sortCol, sortDir, expanded]);

  // Fetch email metadata when detail task changes
  useEffect(() => {
    if (detailTask && detailTask.source?.startsWith("email") && detailTask.sourceEmailId) {
      getEmailMetadata(detailTask.sourceEmailId).then(setEmailMeta);
    } else {
      setEmailMeta(null);
    }
  }, [detailTask]);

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
        <div className="relative">
          <TaskFiltersBar
            filters={filters}
            clients={clients}
            onFilterChange={setFilters}
            showDuplicates={showDuplicates}
            onToggleDuplicates={() => setShowDuplicates((v) => !v)}
          />

          {/* Quick Capture Input */}
          <div className="mb-3">
            <input
              ref={captureRef}
              type="text"
              placeholder="Add a task... (press Enter to create)"
              value={captureValue}
              onChange={(e) => setCaptureValue(e.target.value)}
              onKeyDown={handleQuickCapture}
              disabled={captureSubmitting}
              className="w-full h-8 rounded-md border border-border bg-secondary px-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary/50 disabled:opacity-50"
            />
          </div>

          <TaskTable
            tasks={displayed}
            onMarkDone={handleMarkDone}
            onRowClick={setDetailTask}
            sortCol={sortCol}
            sortDir={sortDir}
            onSort={handleSort}
            selectedIndex={selectedIndex}
            onSelect={setSelectedIndex}
            duplicateCounts={duplicateCounts}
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
              emailMeta={emailMeta}
            />
          )}
          {dialogOpen && (
            <CreateTaskDialog
              onClose={() => setDialogOpen(false)}
              clients={clients}
            />
          )}

          {/* Success Toast */}
          <div
            className={cn(
              "absolute bottom-0 right-0 z-50 px-3 py-1.5 rounded-md bg-emerald/90 text-white text-xs font-medium pointer-events-none transition-opacity duration-300",
              showToast ? "opacity-100" : "opacity-0",
            )}
          >
            Task created
          </div>

          {/* Keyboard Shortcuts Help Overlay */}
          {showHelp && (
            <div className="fixed bottom-4 right-4 z-50 rounded-xl border border-border bg-card shadow-xl p-4 min-w-[220px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">Keyboard shortcuts</span>
                <button
                  onClick={() => setShowHelp(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Close shortcuts help"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <table className="w-full text-[11px] font-mono">
                <tbody>
                  {[
                    ["j / k", "Navigate tasks"],
                    ["Enter", "Open task detail"],
                    ["d", "Mark as done"],
                    ["n", "New task (capture)"],
                    ["Esc", "Close modal"],
                    ["?", "This help"],
                  ].map(([key, desc]) => (
                    <tr key={key}>
                      <td className="pr-3 py-0.5 text-primary font-semibold">{key}</td>
                      <td className="py-0.5 text-muted-foreground">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </PanelShell>
  );
}

interface TaskFiltersBarProps {
  filters: TaskFilters;
  clients: string[];
  onFilterChange: (filters: TaskFilters) => void;
  showDuplicates: boolean;
  onToggleDuplicates: () => void;
}

function TaskFiltersBar({
  filters,
  clients,
  onFilterChange,
  showDuplicates,
  onToggleDuplicates,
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

      <button
        onClick={onToggleDuplicates}
        className={cn(
          "h-8 rounded-md border px-2.5 text-[13px] transition-colors",
          showDuplicates
            ? "border-amber bg-amber/10 text-amber"
            : "border-border bg-secondary text-muted-foreground hover:text-foreground",
        )}
      >
        {showDuplicates ? "Hide duplicates" : "Show duplicates"}
      </button>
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
  selectedIndex: number;
  onSelect: (index: number) => void;
  duplicateCounts: Record<string, number>;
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

function TaskRow({
  task,
  index,
  isSelected,
  duplicateCounts,
  onMarkDone,
  onRowClick,
  onSelect,
}: {
  task: Task;
  index: number;
  isSelected: boolean;
  duplicateCounts: Record<string, number>;
  onMarkDone: (task: Task) => void;
  onRowClick: (task: Task) => void;
  onSelect: (index: number) => void;
}) {
  return (
    <tr
      key={task.id}
      className={cn(
        "border-b border-border/50 last:border-0 hover:bg-accent/30 transition-colors cursor-pointer group",
        isSelected && "border-l-2 border-primary bg-accent/20",
      )}
      onClick={() => {
        onSelect(index);
        onRowClick(task);
      }}
    >
      <td className={cn("py-2 pr-3", isSelected ? "pl-2" : "pl-4")}>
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
          {duplicateCounts[String(task.id)] > 0 && (
            <span className="inline-flex items-center text-[10px] font-mono px-1 py-0.5 rounded bg-amber/10 text-amber shrink-0">
              seen {duplicateCounts[String(task.id)]}x
            </span>
          )}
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
  );
}

function TaskTable({
  tasks,
  onMarkDone,
  onRowClick,
  sortCol,
  sortDir,
  onSort,
  selectedIndex,
  onSelect,
  duplicateCounts,
}: TaskTableProps) {
  // Separate grouped vs ungrouped tasks
  const ungrouped = tasks.filter((t) => !t.groupId);
  const groupedTasks = tasks.filter((t) => t.groupId);

  // Build a map of groupId → tasks[], preserving original order
  const groupMap = new Map<string, { label: string; tasks: Task[] }>();
  for (const task of groupedTasks) {
    const gid = task.groupId!;
    if (!groupMap.has(gid)) {
      groupMap.set(gid, { label: task.groupLabel ?? gid, tasks: [] });
    }
    groupMap.get(gid)!.tasks.push(task);
  }

  // Default collapse state: groups with > 2 tasks collapsed, ≤ 2 expanded
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => {
    const s = new Set<string>();
    for (const [gid, { tasks: gtasks }] of groupMap) {
      if (gtasks.length > 2) s.add(gid);
    }
    return s;
  });

  function toggleGroup(gid: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(gid)) next.delete(gid);
      else next.add(gid);
      return next;
    });
  }

  // Build a flat list for index tracking (ungrouped first, then groups in order)
  // We need a global index for keyboard navigation: ungrouped tasks get indices,
  // grouped task rows also count but group header rows don't.
  const flatRows: Task[] = [
    ...ungrouped,
    ...[...groupMap.values()].flatMap(({ tasks: gtasks }) => gtasks),
  ];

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
          {ungrouped.map((task) => {
            const index = flatRows.indexOf(task);
            return (
              <TaskRow
                key={task.id}
                task={task}
                index={index}
                isSelected={index === selectedIndex}
                duplicateCounts={duplicateCounts}
                onMarkDone={onMarkDone}
                onRowClick={onRowClick}
                onSelect={onSelect}
              />
            );
          })}
          {[...groupMap.entries()].map(([groupId, { label: groupLabel, tasks: gtasks }]) => {
            const collapsed = collapsedGroups.has(groupId);
            const todoCount = gtasks.filter((t) => t.status !== "done").length;
            const doneCount = gtasks.filter((t) => t.status === "done").length;
            return (
              <React.Fragment key={`group-${groupId}`}>
                <tr
                  className="bg-secondary/30 cursor-pointer hover:bg-secondary/50"
                  onClick={() => toggleGroup(groupId)}
                >
                  <td className="py-1.5 pl-4" colSpan={1}>
                    <ChevronRight className={cn("w-3.5 h-3.5 transition-transform", !collapsed && "rotate-90")} />
                  </td>
                  <td className="py-1.5 pr-3 font-medium text-[13px]" colSpan={4}>
                    {groupLabel}
                  </td>
                  <td className="py-1.5 pr-4 text-muted-foreground text-[11px] font-mono" colSpan={2}>
                    {todoCount} to do{doneCount > 0 ? `, ${doneCount} done` : ""}
                  </td>
                </tr>
                {!collapsed && gtasks.map((task) => {
                  const index = flatRows.indexOf(task);
                  return (
                    <TaskRow
                      key={task.id}
                      task={task}
                      index={index}
                      isSelected={index === selectedIndex}
                      duplicateCounts={duplicateCounts}
                      onMarkDone={onMarkDone}
                      onRowClick={onRowClick}
                      onSelect={onSelect}
                    />
                  );
                })}
              </React.Fragment>
            );
          })}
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
  emailMeta?: Awaited<ReturnType<typeof getEmailMetadata>>;
}

function TaskDetailDialog({ task, onClose, onMarkDone, emailMeta }: TaskDetailDialogProps) {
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

        {emailMeta && (
          <div className="px-5 pb-4">
            <div className="rounded-lg bg-secondary/50 border border-border/50 px-3.5 py-3">
              <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1.5">
                Source Email
              </p>
              <p className="text-sm font-medium">{emailMeta.subject}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                From {emailMeta.fromName ?? emailMeta.fromAddress} · {emailMeta.receivedAt ? new Date(emailMeta.receivedAt).toLocaleDateString() : ''}
              </p>
              {emailMeta.bodyPreview && (
                <p className="text-xs text-foreground/70 mt-2 line-clamp-3">{emailMeta.bodyPreview}</p>
              )}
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
