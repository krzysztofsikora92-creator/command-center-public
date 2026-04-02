import dotenv from "dotenv";
dotenv.config({ override: true });
import Anthropic from "@anthropic-ai/sdk";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq, and, isNull } from "drizzle-orm";
import { tasks, meetings, processedTranscripts, systemStatus } from "../db/schema";
import { findDuplicate } from "./dedup-tasks";
import { deduplicateTranscripts } from "./transcript/dedup";
import { extractFromTranscript } from "./transcript/llm-extract";
import {
  createNotionClient,
  fetchUnprocessedTranscripts,
  fetchTranscriptById,
  markTranscriptProcessed,
} from "./transcript/notion-client";
import type {
  FetchedTranscript,
  TranscriptProcessedResult,
} from "./transcript/types";
import path from "path";

// ── CLI flags ──

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const RETRY_ERRORS = args.includes("--retry-errors");

// ── DB helpers ──

function recordProcessed(
  db: ReturnType<typeof drizzle>,
  transcript: FetchedTranscript,
  result: TranscriptProcessedResult,
  taskCount: number,
) {
  db.insert(processedTranscripts)
    .values({
      notionPageId: transcript.notionPageId,
      meetingTitle: transcript.meetingTitle,
      meetingDate: transcript.date,
      result,
      tasksCreated: taskCount,
      processedAt: new Date().toISOString(),
    })
    .run();
}

function saveMeeting(
  db: ReturnType<typeof drizzle>,
  transcript: FetchedTranscript,
  summary: string,
  client: string | null,
) {
  db.insert(meetings)
    .values({
      title: transcript.meetingTitle,
      date: transcript.date,
      attendees: transcript.participants,
      summary,
      transcriptPath: transcript.notionPageId,
      client,
      createdAt: new Date().toISOString(),
    })
    .run();
}

const MY_NAMES = (process.env.USER_NAME ?? "Alex")
  .toLowerCase()
  .split(/\s+/)
  .reduce<string[]>((acc, _, i, parts) => {
    acc.push(parts.slice(0, i + 1).join(" "));
    return acc;
  }, []);

function saveTasks(
  db: ReturnType<typeof drizzle>,
  extracted: {
    title: string;
    description: string;
    client: string | null;
    priority: string;
    dueDate: string | null;
    owner?: string | null;
    groupId?: string | null;
    groupLabel?: string | null;
  }[],
  notionPageId: string,
): number {
  const now = new Date().toISOString();
  let saved = 0;
  for (const task of extracted) {
    // Skip tasks assigned to someone other than Krzysztof
    if (task.owner) {
      const ownerNorm = task.owner.toLowerCase().trim();
      const isMyTask = MY_NAMES.some((n) => ownerNorm.includes(n));
      if (!isMyTask) {
        console.log(`  [skip] "${task.title}" — assigned to ${task.owner}`);
        continue;
      }
    }
    const existingTasks = db.select({ id: tasks.id, title: tasks.title })
      .from(tasks)
      .where(and(
        eq(tasks.status, 'todo'),
        task.client ? eq(tasks.client, task.client) : isNull(tasks.client)
      ))
      .all();

    const duplicateId = findDuplicate(task.title, existingTasks);
    if (duplicateId !== null) {
      console.log(`  [dedup] "${task.title}" → duplicate of task ${duplicateId}`);
    }

    db.insert(tasks)
      .values({
        title: task.title,
        description: task.description,
        client: task.client,
        priority: task.priority as "high" | "medium" | "low",
        status: "todo",
        source: "meeting",
        sourceRef: notionPageId,
        dueDate: task.dueDate,
        groupId: task.groupId ?? null,
        groupLabel: task.groupLabel ?? null,
        duplicateOf: duplicateId !== null ? String(duplicateId) : null,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    saved++;
  }
  return saved;
}

// ── Retry errors ──

async function retryErrors(
  db: ReturnType<typeof drizzle>,
  anthropic: Anthropic,
  notionClient: ReturnType<typeof createNotionClient>,
) {
  const errorRows = db
    .select()
    .from(processedTranscripts)
    .where(eq(processedTranscripts.result, "extraction_error"))
    .all();

  if (errorRows.length === 0) {
    console.log("No extraction errors to retry.");
    return;
  }

  console.log(`Retrying ${errorRows.length} previously failed extractions...`);
  let recovered = 0;

  for (const row of errorRows) {
    try {
      const transcript = await fetchTranscriptById(
        notionClient,
        row.notionPageId,
      );
      if (!transcript) {
        console.error(`  [${row.notionPageId}] could not re-fetch from Notion`);
        continue;
      }

      const { summary, tasks: extracted } = await extractFromTranscript(
        anthropic,
        transcript,
      );
      const count = saveTasks(db, extracted, row.notionPageId);

      const inferredClient = extracted.find((t) => t.client)?.client ?? null;
      saveMeeting(db, transcript, summary, inferredClient);

      db.update(processedTranscripts)
        .set({
          result: count > 0 ? "extracted_tasks" : "no_tasks",
          tasksCreated: count,
          processedAt: new Date().toISOString(),
        })
        .where(eq(processedTranscripts.id, row.id))
        .run();

      await markTranscriptProcessed(notionClient, row.notionPageId);
      console.log(`  [${row.notionPageId}] → ${count} task(s)`);
      recovered += count;
    } catch (error) {
      console.error(`  [${row.notionPageId}] retry failed:`, error);
    }
  }

  console.log(`Retry complete. Recovered ${recovered} tasks.`);
}

// ── Summary ──

interface RunStats {
  fetched: number;
  deduplicated: number;
  sentForExtraction: number;
  tasksCreated: number;
  meetingsCreated: number;
  errors: number;
}

function printSummary(stats: RunStats) {
  console.log("\n── Summary ──");
  console.log(`Transcripts fetched from Notion: ${stats.fetched}`);
  console.log(`Already processed (skipped): ${stats.deduplicated}`);
  console.log(`Sent for extraction: ${stats.sentForExtraction}`);
  console.log(`Tasks created: ${stats.tasksCreated}`);
  console.log(`Meetings created: ${stats.meetingsCreated}`);
  console.log(`Errors: ${stats.errors}`);
}

// ── Main ──

async function main() {
  const notionApiKey = process.env.NOTION_API_KEY;
  if (!notionApiKey) {
    console.error("NOTION_API_KEY is required. Set it in .env");
    process.exit(1);
  }

  const dbPath = path.join(process.cwd(), "command-center.db");
  const sqlite = new Database(dbPath);
  const db = drizzle(sqlite);
  const notionClient = createNotionClient(notionApiKey);

  if (RETRY_ERRORS) {
    const anthropic = new Anthropic();
    await retryErrors(db, anthropic, notionClient);
    sqlite.close();
    return;
  }

  const anthropic = DRY_RUN ? null : new Anthropic();

  const stats: RunStats = {
    fetched: 0,
    deduplicated: 0,
    sentForExtraction: 0,
    tasksCreated: 0,
    meetingsCreated: 0,
    errors: 0,
  };

  // Stage 1: Fetch from Notion + dedup
  console.log("Fetching unprocessed transcripts from Notion...");
  const fetched = await fetchUnprocessedTranscripts(notionClient);
  stats.fetched = fetched.length;

  const { newTranscripts, alreadyProcessed } = deduplicateTranscripts(
    db,
    fetched,
  );
  stats.deduplicated = alreadyProcessed;

  console.log(
    `Fetched ${fetched.length} transcripts, ${alreadyProcessed} already processed, ${newTranscripts.length} new to process`,
  );

  if (newTranscripts.length === 0) {
    printSummary(stats);
    sqlite.close();
    return;
  }

  if (DRY_RUN) {
    for (const t of newTranscripts) {
      console.log(
        `  [DRY] Would process: "${t.meetingTitle}" (${t.date ?? "no date"})`,
      );
    }
    printSummary(stats);
    sqlite.close();
    return;
  }

  // Stage 2 + 3: Extract and write
  stats.sentForExtraction = newTranscripts.length;

  for (const transcript of newTranscripts) {
    try {
      const { summary, tasks: extracted } = await extractFromTranscript(
        anthropic!,
        transcript,
      );
      const count = saveTasks(db, extracted, transcript.notionPageId);
      const result: TranscriptProcessedResult =
        count > 0 ? "extracted_tasks" : "no_tasks";

      const inferredClient = extracted.find((t) => t.client)?.client ?? null;
      saveMeeting(db, transcript, summary, inferredClient);
      stats.meetingsCreated++;

      recordProcessed(db, transcript, result, count);
      stats.tasksCreated += count;

      await markTranscriptProcessed(notionClient, transcript.notionPageId);

      console.log(
        `  [${transcript.notionPageId}] "${transcript.meetingTitle}" → ${count} task(s)`,
      );
    } catch (error) {
      console.error(`  [${transcript.notionPageId}] extraction failed:`, error);
      recordProcessed(db, transcript, "extraction_error", 0);
      stats.errors++;
    }
  }

  // Write last_refresh timestamp
  db.insert(systemStatus).values({ key: "last_refresh", value: new Date().toISOString(), updatedAt: new Date().toISOString() }).onConflictDoUpdate({ target: systemStatus.key, set: { value: new Date().toISOString(), updatedAt: new Date().toISOString() } }).run();

  // Generate daily briefing
  if (!DRY_RUN && anthropic) {
    try {
      const today = new Date();
      const todayStr = today.toISOString().slice(0, 10);
      const formattedDate = today.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

      const openTasks = db.select().from(tasks).where(eq(tasks.status, "todo")).all();
      const inProgressTasks = db.select().from(tasks).where(eq(tasks.status, "in_progress")).all();
      const allOpenTasks = [...openTasks, ...inProgressTasks];

      const highCount = allOpenTasks.filter((t) => t.priority === "high").length;
      const mediumCount = allOpenTasks.filter((t) => t.priority === "medium").length;
      const lowCount = allOpenTasks.filter((t) => t.priority === "low").length;

      const dueTodayTasks = allOpenTasks.filter((t) => t.dueDate === todayStr);
      const overdueTasks = allOpenTasks.filter((t) => t.dueDate && t.dueDate < todayStr);

      const dueTodayList = dueTodayTasks.length > 0 ? dueTodayTasks.map((t) => t.title).join(", ") : "none";
      const overdueList = overdueTasks.length > 0 ? overdueTasks.map((t) => t.title).join(", ") : "none";

      const clientCounts: Record<string, number> = {};
      for (const t of allOpenTasks) {
        const c = t.client ?? "Unknown";
        clientCounts[c] = (clientCounts[c] ?? 0) + 1;
      }
      const clientList = Object.entries(clientCounts).map(([c, n]) => `${c}: ${n} tasks`).join(", ") || "none";

      const prompt = `You are a personal productivity assistant generating a morning briefing. Write 3–5 sentences summarizing what needs attention today. Be specific: use task names, client names, and deadlines. Do not use filler phrases or motivational language. Write in second person ("You have...").

Current state:
- Date: ${formattedDate}
- Open tasks: ${allOpenTasks.length} (${highCount} high priority, ${mediumCount} medium, ${lowCount} low)
- Due today: ${dueTodayList}
- Overdue: ${overdueList}
- New since last briefing: ${stats.tasksCreated} tasks extracted from ${stats.sentForExtraction} new meetings this run
- Clients with open work: ${clientList}

Write the briefing:`;

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }],
      });

      const briefingText = response.content[0].type === "text" ? response.content[0].text.trim() : "";
      if (briefingText) {
        db.insert(systemStatus)
          .values({ key: "daily_briefing", value: briefingText, updatedAt: new Date().toISOString() })
          .onConflictDoUpdate({ target: systemStatus.key, set: { value: briefingText, updatedAt: new Date().toISOString() } })
          .run();
        console.log("Daily briefing generated.");
      }
    } catch (err) {
      console.warn("Warning: failed to generate daily briefing:", err);
    }
  }

  printSummary(stats);
  sqlite.close();
}

main().catch((err) => {
  console.error("Transcript parsing failed:", err);
  process.exit(1);
});
