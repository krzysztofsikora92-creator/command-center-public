export interface Task {
  id: number;
  title: string;
  description: string | null;
  client: string | null;
  priority: "high" | "medium" | "low" | null;
  status: "todo" | "in_progress" | "done" | null;
  source: "email_inbox_1" | "email_inbox_2" | "meeting" | "manual" | null;
  sourceRef: string | null;
  dueDate: string | null;
  recurrence: "none" | "weekly" | "biweekly" | "monthly" | null;
  recurrenceDayOfWeek: number | null;
  sourceEmailId?: string | null;
  groupId?: string | null;
  groupLabel?: string | null;
  duplicateOf?: string | null;

  createdAt: string | null;
  updatedAt: string | null;
}

export interface TaskFilters {
  client: string | null;
  priority: string | null;
  status: string | null;
}
