"use server";

import { db } from "@/db";
import { tasks } from "@/db/schema";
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

export async function updateTaskStatus(
  id: number,
  status: "todo" | "in_progress" | "done",
): Promise<void> {
  try {
    db.update(tasks)
      .set({ status, updatedAt: new Date().toISOString() })
      .where(eq(tasks.id, id))
      .run();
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
}

export async function createTask(
  input: CreateTaskInput,
): Promise<{ id: number }> {
  try {
    const now = new Date().toISOString();
    const result = db
      .insert(tasks)
      .values({
        title: input.title,
        description: input.description ?? null,
        client: input.client ?? null,
        priority: input.priority ?? null,
        status: input.status ?? "todo",
        source: input.source ?? "manual",
        dueDate: input.dueDate ?? null,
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
