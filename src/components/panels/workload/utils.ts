import type { Task } from "@/components/panels/tasks/types";
import type { ChartDatum } from "./types";

export interface DeadlineGroup {
  label: string;
  count: number;
  color: string;
}

export function aggregateByDeadline(tasks: Task[]): DeadlineGroup[] {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const in7 = new Date(now); in7.setDate(now.getDate()+7);
  const in7Str = `${in7.getFullYear()}-${String(in7.getMonth()+1).padStart(2,'0')}-${String(in7.getDate()).padStart(2,'0')}`;
  const in14 = new Date(now); in14.setDate(now.getDate()+14);
  const in14Str = `${in14.getFullYear()}-${String(in14.getMonth()+1).padStart(2,'0')}-${String(in14.getDate()).padStart(2,'0')}`;

  const open = tasks.filter(t => t.status !== 'done');
  const overdue = open.filter(t => t.dueDate && t.dueDate < todayStr).length;
  const today = open.filter(t => t.dueDate === todayStr).length;
  const thisWeek = open.filter(t => t.dueDate && t.dueDate > todayStr && t.dueDate <= in7Str).length;
  const nextWeek = open.filter(t => t.dueDate && t.dueDate > in7Str && t.dueDate <= in14Str).length;
  const noDate = open.filter(t => !t.dueDate).length;

  const groups: DeadlineGroup[] = [];
  if (overdue > 0) groups.push({ label: "Overdue", count: overdue, color: "#ef4444" });
  if (today > 0) groups.push({ label: "Due today", count: today, color: "#f59e0b" });
  if (thisWeek > 0) groups.push({ label: "This week", count: thisWeek, color: "#3b82f6" });
  if (nextWeek > 0) groups.push({ label: "Next week", count: nextWeek, color: "#6366f1" });
  if (noDate > 0) groups.push({ label: "No date", count: noDate, color: "#7c8091" });
  return groups;
}

export function completedThisWeek(tasks: Task[]): number {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const cutoff = sevenDaysAgo.toISOString();
  return tasks.filter(t => t.status === 'done' && t.updatedAt && t.updatedAt >= cutoff).length;
}

export function aggregateByClient(tasks: Task[]): ChartDatum[] {
  const counts = new Map<string, number>();
  for (const t of tasks) {
    const key = t.client ?? "Unassigned";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const PRIORITY_ORDER = ["high", "medium", "low"] as const;
const PRIORITY_LABELS: Record<string, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export function aggregateByPriority(tasks: Task[]): ChartDatum[] {
  const counts = new Map<string, number>();
  for (const t of tasks) {
    const key = t.priority ?? "unset";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const result: ChartDatum[] = [];
  for (const p of PRIORITY_ORDER) {
    const val = counts.get(p);
    if (val) result.push({ name: PRIORITY_LABELS[p], value: val });
  }
  const unset = counts.get("unset");
  if (unset) result.push({ name: "Unset", value: unset });
  return result;
}

const STATUS_ORDER = ["todo", "in_progress", "done"] as const;
const STATUS_LABELS: Record<string, string> = {
  todo: "Todo",
  in_progress: "In Progress",
  done: "Done",
};

export function aggregateByStatus(tasks: Task[]): ChartDatum[] {
  const counts = new Map<string, number>();
  for (const t of tasks) {
    const key = t.status ?? "unknown";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const result: ChartDatum[] = [];
  for (const s of STATUS_ORDER) {
    const val = counts.get(s);
    if (val) result.push({ name: STATUS_LABELS[s], value: val });
  }
  const unknown = counts.get("unknown");
  if (unknown) result.push({ name: "Unknown", value: unknown });
  return result;
}
