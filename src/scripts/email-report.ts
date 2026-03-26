import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { processedEmails } from "../db/schema";
import { count, min, max, sum } from "drizzle-orm";
import path from "path";

async function main() {
  const dbPath = path.join(process.cwd(), "command-center.db");
  const sqlite = new Database(dbPath);
  const db = drizzle(sqlite);

  const totalRow = db.select({ total: count() }).from(processedEmails).get();
  const total = totalRow?.total ?? 0;

  if (total === 0) {
    console.log("No processed emails found.");
    sqlite.close();
    return;
  }

  const byResult = db
    .select({
      result: processedEmails.result,
      cnt: count(),
      taskSum: sum(processedEmails.tasksCreated),
    })
    .from(processedEmails)
    .groupBy(processedEmails.result)
    .all();

  const dateRange = db
    .select({
      earliest: min(processedEmails.processedAt),
      latest: max(processedEmails.processedAt),
    })
    .from(processedEmails)
    .get();

  const totalTasks = db
    .select({ total: sum(processedEmails.tasksCreated) })
    .from(processedEmails)
    .get();

  console.log("── Email Processing Report ──\n");
  console.log(`Total emails processed: ${total}`);
  console.log(`Total tasks created: ${totalTasks?.total ?? 0}`);
  console.log(
    `Date range: ${dateRange?.earliest ?? "?"} to ${dateRange?.latest ?? "?"}`,
  );
  console.log("\nBreakdown by result:");

  const resultLabels: Record<string, string> = {
    extracted_tasks: "Extracted tasks",
    no_tasks: "No tasks found",
    extraction_error: "Extraction error",
    filtered_newsletter: "Filtered (newsletter)",
    filtered_calendar: "Filtered (calendar)",
    filtered_notification: "Filtered (notification)",
    filtered_autoreply: "Filtered (auto-reply)",
    filtered_meeting_join: "Filtered (meeting join)",
    filtered_personal: "Filtered (personal)",
  };

  for (const row of byResult) {
    const label = resultLabels[row.result] ?? row.result;
    const taskInfo =
      row.result === "extracted_tasks" ? ` (${row.taskSum} tasks)` : "";
    console.log(`  ${label}: ${row.cnt}${taskInfo}`);
  }

  sqlite.close();
}

main().catch((err) => {
  console.error("Report failed:", err);
  process.exit(1);
});
