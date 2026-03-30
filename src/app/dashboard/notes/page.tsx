import { NotesPanel } from "@/components/panels/notes";
import { getNotes } from "@/components/panels/notes/actions";

export default async function NotesPage() {
  let notes: Awaited<ReturnType<typeof getNotes>>;
  let error: string | null = null;
  try {
    notes = await getNotes();
  } catch {
    notes = [];
    error = "Could not load notes from database";
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Notes</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Your quick notes and reminders.
        </p>
      </header>
      <NotesPanel notes={notes} error={error} fullPage />
    </div>
  );
}
