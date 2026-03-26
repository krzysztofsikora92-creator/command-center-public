import type { Task, TaskFilters } from "./types";

const PRIORITY_ORDER: Record<string, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function filterTasks(
  tasks: Task[],
  filters: TaskFilters,
  view?: string,
): Task[] {
  let result = tasks;

  if (filters.client) {
    result = result.filter((t) => t.client === filters.client);
  }
  if (filters.priority) {
    result = result.filter((t) => t.priority === filters.priority);
  }
  if (filters.status) {
    result = result.filter((t) => t.status === filters.status);
  }
  if (view === "today") {
    const todayStr = new Date().toISOString().split("T")[0];
    result = result.filter((t) => t.dueDate === todayStr);
  }

  return result;
}

export function sortByPriority(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const aOrder = a.priority ? (PRIORITY_ORDER[a.priority] ?? 3) : 3;
    const bOrder = b.priority ? (PRIORITY_ORDER[b.priority] ?? 3) : 3;
    return aOrder - bOrder;
  });
}

export function formatDueDate(date: string | null): string {
  if (!date) return "\u2014";
  const d = new Date(date + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatSource(source: Task["source"]): string {
  if (!source) return "\u2014";
  const map: Record<string, string> = {
    email_inbox_1: "Email 1",
    email_inbox_2: "Email 2",
    meeting: "Meeting",
    manual: "Manual",
  };
  return map[source] ?? source;
}
