import { TasksPanel } from "@/components/panels/tasks";
import { getTasks } from "@/components/panels/tasks/actions";
import type { Task } from "@/components/panels/tasks/types";

export default async function TasksPage() {
  let tasks: Task[] = [];
  let error: string | null = null;
  try {
    tasks = await getTasks();
  } catch {
    tasks = [];
    error = "Could not load tasks from database";
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Tasks</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          All active tasks across your projects.
        </p>
      </header>
      <TasksPanel tasks={tasks} error={error} fullPage />
    </div>
  );
}
