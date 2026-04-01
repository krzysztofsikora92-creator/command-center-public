"use server";

import { db } from "@/db";
import { tasks, emailMetadata } from "@/db/schema";
import { desc, eq, ne } from "drizzle-orm";
import type { Task } from "./types";


export async function getTasks(): Promise<Task[]> {
  try {
    const rows = await db
      .select()
      .from(tasks)
      .where(ne(tasks.status, "done"))
      .orderBy(desc(tasks.createdAt));
    return rows as Task[];
  } catch (error) {
    console.error("Failed to fetch tasks:", error);
    throw new Error("Could not load tasks from database");
  }
}

// ── Recurrence helpers ──

type Recurrence = "weekly" | "biweekly" | "monthly";

/**
 * Returns the next ISO date string (YYYY-MM-DD) for a given recurrence rule.
 * For weekly/biweekly the target weekday (0=Sun … 6=Sat) is used.
 */
function calcNextDueDate(
  recurrence: Recurrence,
  dayOfWeek: number | null,
  currentDueDate: string | null,
): string {
  const base = currentDueDate
    ? new Date(currentDueDate + "T00:00:00")
    : new Date();

  const next = new Date(base);

  if (recurrence === "weekly") {
    if (dayOfWeek !== null) {
      const diff = ((dayOfWeek - next.getDay() + 7) % 7) || 7;
      next.setDate(next.getDate() + diff);
    } else {
      next.setDate(next.getDate() + 7);
    }
  } else if (recurrence === "biweekly") {
    if (dayOfWeek !== null) {
      const diff = ((dayOfWeek - next.getDay() + 7) % 7) || 7;
      next.setDate(next.getDate() + diff + 7);
    } else {
      next.setDate(next.getDate() + 14);
    }
  } else if (recurrence === "monthly") {
    next.setMonth(next.getMonth() + 1);
  }

  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

export async function updateTaskStatus(
  id: number,
  status: "todo" | "in_progress" | "done",
): Promise<void> {
  try {
    const now = new Date().toISOString();

    const task = db.select().from(tasks).where(eq(tasks.id, id)).get() as
      | Task
      | undefined;

    db.update(tasks)
      .set({ status, updatedAt: now })
      .where(eq(tasks.id, id))
      .run();

    // Spawn next instance when a recurring task is completed
    if (
      status === "done" &&
      task &&
      task.recurrence &&
      task.recurrence !== "none"
    ) {
      const nextDue = calcNextDueDate(
        task.recurrence as Recurrence,
        task.recurrenceDayOfWeek,
        task.dueDate,
      );

      db.insert(tasks)
        .values({
          title: task.title,
          description: task.description,
          client: task.client,
          priority: task.priority,
          status: "todo",
          source: task.source,
          sourceRef: task.sourceRef,
          dueDate: nextDue,
          recurrence: task.recurrence,
          recurrenceDayOfWeek: task.recurrenceDayOfWeek,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }
  } catch (error) {
    console.error("Failed to update task status:", error);
    throw new Error("Could not update task status");
  }
}

interface CreateTaskInput {
  title: string;
  description?: string;
  client?: string;
  priority?: "high" | "medium" | "low";
  status?: "todo" | "in_progress" | "done";
  source?: "email_inbox_1" | "email_inbox_2" | "meeting" | "manual";
  dueDate?: string;
  recurrence?: "none" | "weekly" | "biweekly" | "monthly";
  recurrenceDayOfWeek?: number;
  groupId?: string;
  groupLabel?: string;
}

export async function recalculatePriorities(): Promise<{ updated: number }> {
  const now = new Date();
  const in3Days = new Date(now); in3Days.setDate(now.getDate()+3);
  const in3DaysStr = `${in3Days.getFullYear()}-${String(in3Days.getMonth()+1).padStart(2,'0')}-${String(in3Days.getDate()).padStart(2,'0')}`;
  const in7Days = new Date(now); in7Days.setDate(now.getDate()+7);
  const in7DaysStr = `${in7Days.getFullYear()}-${String(in7Days.getMonth()+1).padStart(2,'0')}-${String(in7Days.getDate()).padStart(2,'0')}`;

  const todoTasks = db.select().from(tasks).where(eq(tasks.status, 'todo')).all() as Task[];
  let updated = 0;
  const nowIso = now.toISOString();

  for (const task of todoTasks) {
    let newPriority: 'high' | 'medium' | 'low' | null = task.priority;
    if (task.dueDate) {
      if (task.dueDate <= in3DaysStr) newPriority = 'high';
      else if (task.dueDate <= in7DaysStr) newPriority = 'medium';
    }
    if (newPriority !== task.priority) {
      db.update(tasks).set({ priority: newPriority, updatedAt: nowIso }).where(eq(tasks.id, task.id)).run();
      updated++;
    }
  }
  return { updated };
}

export async function getEmailMetadata(emailId: string) {
  try {
    return db.select().from(emailMetadata).where(eq(emailMetadata.id, emailId)).get() ?? null;
  } catch { return null; }
}

export async function createTask(
  input: CreateTaskInput,
): Promise<{ id: number }> {
  try {
    const now = new Date().toISOString();

    const recurrence =
      input.recurrence && input.recurrence !== "none"
        ? input.recurrence
        : null;

    // Auto-calculate the first due date when a weekday is specified but no date given
    let dueDate = input.dueDate ?? null;
    if (
      recurrence &&
      recurrence !== "monthly" &&
      input.recurrenceDayOfWeek !== undefined &&
      !dueDate
    ) {
      dueDate = calcNextDueDate(
        recurrence as Recurrence,
        input.recurrenceDayOfWeek,
        null,
      );
    }

    const result = db
      .insert(tasks)
      .values({
        title: input.title,
        description: input.description ?? null,
        client: input.client ?? null,
        priority: input.priority ?? null,
        status: input.status ?? "todo",
        source: input.source ?? "manual",
        dueDate,
        recurrence,
        recurrenceDayOfWeek: input.recurrenceDayOfWeek ?? null,
        groupId: input.groupId ?? null,
        groupLabel: input.groupLabel ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: tasks.id })
      .get();
    return result;
  } catch (error) {
    console.error("Failed to create task:", error);
    throw new Error("Could not create task");
  }
}
