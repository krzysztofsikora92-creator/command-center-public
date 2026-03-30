import { MeetingsPanel } from "@/components/panels/meetings";
import { getMeetings } from "@/components/panels/meetings/actions";
import { getTasks } from "@/components/panels/tasks/actions";

export default async function MeetingsPage() {
  let meetings: Awaited<ReturnType<typeof getMeetings>>;
  let tasks: Awaited<ReturnType<typeof getTasks>>;
  let error: string | null = null;
  try {
    [meetings, tasks] = await Promise.all([getMeetings(), getTasks()]);
  } catch {
    meetings = [];
    tasks = [];
    error = "Could not load meetings from database";
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Meetings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          All meetings with extracted tasks and summaries.
        </p>
      </header>
      <MeetingsPanel meetings={meetings} tasks={tasks} error={error} fullPage />
    </div>
  );
}
