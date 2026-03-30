import { WorkloadPanel } from "@/components/panels/workload";
import { getTasks } from "@/components/panels/tasks/actions";

export default async function WorkloadPage() {
  let tasks: Awaited<ReturnType<typeof getTasks>>;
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
        <h1 className="text-xl font-semibold tracking-tight">Workload</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Task distribution across clients, priorities, and statuses.
        </p>
      </header>
      <WorkloadPanel tasks={tasks} error={error} fullPage />
    </div>
  );
}
