import dotenv from "dotenv";
dotenv.config({ override: true });
import Anthropic from "@anthropic-ai/sdk";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq } from "drizzle-orm";
import { tasks, meetings, processedTranscripts, systemStatus } from "../db/schema";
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

function saveTasks(
  db: ReturnType<typeof drizzle>,
  extracted: {
    title: string;
    description: string;
    client: string | null;
    priority: string;
    dueDate: string | null;
  }[],
  notionPageId: string,
): number {
  const now = new Date().toISOString();
  for (const task of extracted) {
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
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }
  return extracted.length;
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

  printSummary(stats);
  sqlite.close();
}

main().catch((err) => {
  console.error("Transcript parsing failed:", err);
  process.exit(1);
});
