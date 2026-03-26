import type { Task } from "@/components/panels/tasks/types";
import type { ChartDatum } from "./types";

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
