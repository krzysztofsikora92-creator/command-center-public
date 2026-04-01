import dotenv from "dotenv";
dotenv.config({ override: true });
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import Anthropic from "@anthropic-ai/sdk";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq, lt, and, isNull } from "drizzle-orm";
import { tasks, processedEmails, systemStatus, emailMetadata, calendarEvents } from "../db/schema";
import { findDuplicate } from "./dedup-tasks";

import { deduplicateEmails } from "./email/dedup";
import { filterEmail, classifyEmail } from "./email/filter";
import { extractTasksWithLLM } from "./email/llm-extract";
import type {
  FetchedEmail,
  ClassifiedEmail,
  ProcessedResult,
} from "./email/types";
import { getOAuth2AccessToken } from "./email/oauth2";
import path from "path";

// ── CLI flags ──

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const RETRY_ERRORS = args.includes("--retry-errors");
const INBOX_FLAG = args.find((a) => a.startsWith("--inbox="));
const INBOX_ONLY = INBOX_FLAG ? Number(INBOX_FLAG.split("=")[1]) : null;
const DAYS_FLAG = args.find((a) => a.startsWith("--days="));
const DAYS_BACK = DAYS_FLAG ? Number(DAYS_FLAG.split("=")[1]) : 7;

// ── IMAP config ──

interface ImapConfigBase {
  host: string;
  port: number;
  user: string;
  source: "email_inbox_1" | "email_inbox_2";
}

interface ImapConfigPassword extends ImapConfigBase {
  authType: "password";
  password: string;
}

interface ImapConfigOAuth2 extends ImapConfigBase {
  authType: "oauth2";
  oauthClientId: string;
  oauthClientSecret: string;
  oauthRefreshToken: string;
}

type ImapConfig = ImapConfigPassword | ImapConfigOAuth2;

function getImapConfigs(): ImapConfig[] {
  const configs: ImapConfig[] = [];

  if (!INBOX_ONLY || INBOX_ONLY === 1) {
    const h = process.env.EMAIL_1_HOST;
    const u = process.env.EMAIL_1_USER;
    const p = process.env.EMAIL_1_PASSWORD;
    if (h && u && p) {
      configs.push({
        host: h,
        port: Number(process.env.EMAIL_1_PORT) || 993,
        user: u,
        authType: "password",
        password: p,
        source: "email_inbox_1",
      });
    }
  }

  if (!INBOX_ONLY || INBOX_ONLY === 2) {
    const h = process.env.EMAIL_2_HOST;
    const u = process.env.EMAIL_2_USER;
    const refreshToken = process.env.EMAIL_2_OAUTH_REFRESH_TOKEN;
    const clientId = process.env.EMAIL_2_OAUTH_CLIENT_ID;
    const clientSecret = process.env.EMAIL_2_OAUTH_CLIENT_SECRET;

    if (h && u && refreshToken && clientId && clientSecret) {
      // OAuth2 auth — preferred for Google Workspace
      configs.push({
        host: h,
        port: Number(process.env.EMAIL_2_PORT) || 993,
        user: u,
        authType: "oauth2",
        oauthClientId: clientId,
        oauthClientSecret: clientSecret,
        oauthRefreshToken: refreshToken,
        source: "email_inbox_2",
      });
    } else {
      // Fallback to password auth
      const p = process.env.EMAIL_2_PASSWORD;
      if (h && u && p) {
        configs.push({
          host: h,
          port: Number(process.env.EMAIL_2_PORT) || 993,
          user: u,
          authType: "password",
          password: p,
          source: "email_inbox_2",
        });
      }
    }
  }

  return configs;
}

// ── IMAP fetch ──

async function buildImapAuth(
  config: ImapConfig,
): Promise<{ user: string; pass?: string; accessToken?: string }> {
  if (config.authType === "oauth2") {
    const accessToken = await getOAuth2AccessToken(
      config.oauthRefreshToken,
      config.oauthClientId,
      config.oauthClientSecret,
    );
    return { user: config.user, accessToken };
  }
  return { user: config.user, pass: config.password };
}

async function fetchEmails(
  config: ImapConfig,
  daysBack: number,
): Promise<FetchedEmail[]> {
  const auth = await buildImapAuth(config);
  const client = new ImapFlow({
    host: config.host,
    port: config.port,
    secure: true,
    auth,
    logger: false,
  });

  const emails: FetchedEmail[] = [];
  const since = new Date();
  since.setDate(since.getDate() - daysBack);

  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");

    try {
      const messages = client.fetch(
        { since },
        { source: true, envelope: true },
      );
      for await (const msg of messages) {
        if (!msg.source) continue;
        const parsed = await simpleParser(msg.source);
        emails.push({
          messageId: parsed.messageId ?? `unknown-${msg.uid}`,
          subject: parsed.subject ?? "(no subject)",
          from: parsed.from?.text ?? "unknown",
          to: (Array.isArray(parsed.to) ? parsed.to[0]?.text : parsed.to?.text) ?? "",
          cc: (Array.isArray(parsed.cc) ? parsed.cc[0]?.text : parsed.cc?.text) ?? "",
          body: parsed.text ?? (parsed.html ? stripHtml(parsed.html) : ""),
          date: parsed.date ?? null,
          headers: {
            listUnsubscribe: getHeader(parsed.headers, "list-unsubscribe"),
            autoSubmitted: getHeader(parsed.headers, "auto-submitted"),
            xAutoResponseSuppress: getHeader(
              parsed.headers,
              "x-auto-response-suppress",
            ),
            xMailer: getHeader(parsed.headers, "x-mailer"),
            contentType:
              parsed.headers?.get("content-type")?.toString() ?? null,
          },
        });
      }
    } finally {
      lock.release();
    }

    await client.logout();
  } catch (error) {
    console.error(`Failed to fetch from ${config.host}:`);
    const err = error as Record<string, unknown>;
    if (err.authenticationFailed) {
      console.error("  Authentication failed.");
      if (err.oauthError) {
        console.error("  OAuth error from server:", err.oauthError);
      }
      console.error(
        "  Check: 1) EMAIL_2_USER matches the OAuth-authorized account",
        "\n         2) Gmail API is enabled in the Google Cloud project",
        "\n         3) Re-run 'npm run oauth:setup' if needed",
      );
    } else {
      console.error(" ", error);
    }
    try {
      await client.logout();
    } catch {
      // ignore
    }
  }

  return emails;
}

function getHeader(
  headers: Map<string, unknown> | undefined,
  name: string,
): string | null {
  if (!headers) return null;
  const val = headers.get(name);
  return val ? String(val) : null;
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ── DB helpers ──

function recordProcessed(
  db: ReturnType<typeof drizzle>,
  email: FetchedEmail,
  inbox: string,
  result: ProcessedResult,
  taskCount: number,
) {
  db.insert(processedEmails)
    .values({
      messageId: email.messageId,
      inbox,
      subject: email.subject,
      fromAddress: email.from,
      result,
      tasksCreated: taskCount,
      processedAt: new Date().toISOString(),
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
    groupId?: string | null;
    groupLabel?: string | null;
  }[],
  source: string,
  messageId: string,
  sourceEmailId?: string,
): number[] {
  const now = new Date().toISOString();
  const insertedIds: number[] = [];
  for (const task of extracted) {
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

    const result = db.insert(tasks)
      .values({
        title: task.title,
        description: task.description,
        client: task.client,
        priority: task.priority as "high" | "medium" | "low",
        status: "todo",
        source: source as "email_inbox_1" | "email_inbox_2",
        sourceRef: messageId,
        sourceEmailId: sourceEmailId ?? null,
        dueDate: task.dueDate,
        groupId: task.groupId ?? null,
        groupLabel: task.groupLabel ?? null,
        duplicateOf: duplicateId !== null ? String(duplicateId) : null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: tasks.id })
      .get();
    if (result) insertedIds.push(result.id);
  }
  return insertedIds;
}

function saveEmailMetadata(
  db: ReturnType<typeof drizzle>,
  email: FetchedEmail,
  taskIds: number[],
) {
  db.insert(emailMetadata).values({
    id: email.messageId,
    fromAddress: email.from,
    fromName: null,
    subject: email.subject ?? null,
    receivedAt: email.date?.toISOString() ?? null,
    bodyPreview: email.body?.slice(0, 500) ?? null,
    taskIds: JSON.stringify(taskIds),
  }).onConflictDoUpdate({
    target: emailMetadata.id,
    set: { taskIds: JSON.stringify(taskIds) },
  }).run();
}

// ── Retry errors ──

async function retryErrors(
  db: ReturnType<typeof drizzle>,
  anthropic: Anthropic,
) {
  const errorRows = db
    .select()
    .from(processedEmails)
    .where(eq(processedEmails.result, "extraction_error"))
    .all();

  if (errorRows.length === 0) {
    console.log("No extraction errors to retry.");
    return;
  }

  console.log(`Retrying ${errorRows.length} previously failed extractions...`);
  let recovered = 0;

  for (const row of errorRows) {
    const stub: ClassifiedEmail = {
      messageId: row.messageId,
      subject: row.subject ?? "",
      from: row.fromAddress ?? "",
      to: "",
      cc: "",
      body: "(body not available for retry — using subject only)",
      date: null,
      headers: {
        listUnsubscribe: null,
        autoSubmitted: null,
        xAutoResponseSuppress: null,
        xMailer: null,
        contentType: null,
      },
      classification: "unclear",
    };

    try {
      const extracted = await extractTasksWithLLM(anthropic, stub);
      const insertedIds = saveTasks(db, extracted, row.inbox, row.messageId, row.messageId);
      const count = insertedIds.length;
      db.update(processedEmails)
        .set({
          result: count > 0 ? "extracted_tasks" : "no_tasks",
          tasksCreated: count,
          processedAt: new Date().toISOString(),
        })
        .where(eq(processedEmails.id, row.id))
        .run();
      console.log(`  [${row.messageId}] → ${count} task(s)`);
      recovered += count;
    } catch (error) {
      console.error(`  [${row.messageId}] retry failed:`, error);
    }
  }

  console.log(`Retry complete. Recovered ${recovered} tasks.`);
}

// ── Summary ──

interface RunStats {
  fetched: number;
  deduplicated: number;
  filteredNewsletter: number;
  filteredCalendar: number;
  filteredNotification: number;
  filteredAutoreply: number;
  filteredMeetingJoin: number;
  filteredPersonal: number;
  sentForExtraction: number;
  tasksCreated: number;
  errors: number;
}

function printSummary(stats: RunStats) {
  const filtered =
    stats.filteredNewsletter +
    stats.filteredCalendar +
    stats.filteredNotification +
    stats.filteredAutoreply +
    stats.filteredMeetingJoin +
    stats.filteredPersonal;

  console.log("\n── Summary ──");
  console.log(`Total emails fetched from IMAP: ${stats.fetched}`);
  console.log(`Already processed (skipped): ${stats.deduplicated}`);
  console.log(`Filtered out: ${filtered}`);
  console.log(`  Newsletter: ${stats.filteredNewsletter}`);
  console.log(`  Calendar: ${stats.filteredCalendar}`);
  console.log(`  Notification: ${stats.filteredNotification}`);
  console.log(`  Auto-reply: ${stats.filteredAutoreply}`);
  console.log(`  Meeting join: ${stats.filteredMeetingJoin}`);
  console.log(`  Personal: ${stats.filteredPersonal}`);
  console.log(`Sent for extraction: ${stats.sentForExtraction}`);
  console.log(`Tasks created: ${stats.tasksCreated}`);
  console.log(`Errors: ${stats.errors}`);
  console.log(`New emails requiring zero API calls: ${filtered}`);
}

// ── Main ──

async function main() {
  const dbPath = path.join(process.cwd(), "command-center.db");
  const sqlite = new Database(dbPath);
  const db = drizzle(sqlite);

  if (RETRY_ERRORS) {
    const anthropic = new Anthropic();
    await retryErrors(db, anthropic);
    sqlite.close();
    return;
  }

  const configs = getImapConfigs();
  if (configs.length === 0) {
    console.error(
      "No IMAP configs found. Set EMAIL_1_HOST, EMAIL_1_USER, EMAIL_1_PASSWORD.",
    );
    process.exit(1);
  }

  const anthropic = DRY_RUN ? null : new Anthropic();

  const stats: RunStats = {
    fetched: 0,
    deduplicated: 0,
    filteredNewsletter: 0,
    filteredCalendar: 0,
    filteredNotification: 0,
    filteredAutoreply: 0,
    filteredMeetingJoin: 0,
    filteredPersonal: 0,
    sentForExtraction: 0,
    tasksCreated: 0,
    errors: 0,
  };

  for (const config of configs) {
    console.log(`\nConnecting to ${config.host} as ${config.user}...`);
    const fetched = await fetchEmails(config, DAYS_BACK);
    stats.fetched += fetched.length;

    // Stage 1: Deduplication
    const { newEmails, alreadyProcessed } = deduplicateEmails(db, fetched);
    stats.deduplicated += alreadyProcessed;
    console.log(
      `Fetched ${fetched.length} emails, ${alreadyProcessed} already processed, ${newEmails.length} new to process`,
    );

    if (newEmails.length === 0) continue;

    // Stage 2: Filter + classify
    const toExtract: ClassifiedEmail[] = [];

    for (const email of newEmails) {
      const filterResult = filterEmail(email);

      if (filterResult) {
        // Count by category
        if (filterResult === "filtered_newsletter") stats.filteredNewsletter++;
        else if (filterResult === "filtered_calendar") stats.filteredCalendar++;
        else if (filterResult === "filtered_notification")
          stats.filteredNotification++;
        else if (filterResult === "filtered_autoreply")
          stats.filteredAutoreply++;
        else if (filterResult === "filtered_meeting_join")
          stats.filteredMeetingJoin++;
        else if (filterResult === "filtered_personal") stats.filteredPersonal++;

        if (!DRY_RUN) {
          recordProcessed(db, email, config.source, filterResult, 0);
        } else {
          console.log(`  [DRY] Filtered: "${email.subject}" → ${filterResult}`);
        }
        continue;
      }

      const classification = classifyEmail(email);
      toExtract.push({ ...email, classification });
    }

    stats.sentForExtraction += toExtract.length;

    if (DRY_RUN) {
      for (const email of toExtract) {
        console.log(
          `  [DRY] Would extract: "${email.subject}" (${email.classification})`,
        );
      }
      continue;
    }

    // Stage 3: LLM extraction
    for (const email of toExtract) {
      try {
        const extracted = await extractTasksWithLLM(anthropic!, email);
        const insertedIds = saveTasks(db, extracted, config.source, email.messageId, email.messageId);
        const count = insertedIds.length;
        const result: ProcessedResult =
          count > 0 ? "extracted_tasks" : "no_tasks";
        recordProcessed(db, email, config.source, result, count);
        if (count > 0) {
          saveEmailMetadata(db, email, insertedIds);
        }
        stats.tasksCreated += count;

        if (count > 0) {
          console.log(
            `  [${email.messageId}] "${email.subject}" → ${count} task(s)`,
          );
        }
      } catch (error) {
        console.error(`  [${email.messageId}] extraction failed:`, error);
        recordProcessed(db, email, config.source, "extraction_error", 0);
        stats.errors++;
      }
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
- New since last briefing: ${stats.tasksCreated} tasks extracted from ${stats.sentForExtraction} new emails this run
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

  // Fetch calendar events
  if (!DRY_RUN) {
    try {
      const icsUrls = [
        process.env.CALENDAR_ICS_URL_1,
        process.env.CALENDAR_ICS_URL_2,
        process.env.CALENDAR_ICS_URL, // legacy single-URL fallback
      ].filter(Boolean) as string[];
      if (icsUrls.length > 0) {
        const { fetchCalendarEvents } = await import("./calendar/fetch");
        let totalEvents = 0;
        for (const icsUrl of icsUrls) {
          const events = await fetchCalendarEvents(icsUrl);
          const fetchedAt = new Date().toISOString();
          for (const ev of events) {
            db.insert(calendarEvents)
              .values({
                id: ev.id,
                title: ev.title,
                startTime: ev.startTime,
                endTime: ev.endTime,
                location: ev.location,
                attendees: JSON.stringify(ev.attendees),
                calendarSource: ev.calendarSource,
                fetchedAt,
              })
              .onConflictDoUpdate({
                target: calendarEvents.id,
                set: {
                  title: ev.title,
                  startTime: ev.startTime,
                  endTime: ev.endTime,
                  location: ev.location,
                  attendees: JSON.stringify(ev.attendees),
                  calendarSource: ev.calendarSource,
                  fetchedAt,
                },
              })
              .run();
          }
          totalEvents += events.length;
        }
        // Delete events older than yesterday
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        db.delete(calendarEvents)
          .where(lt(calendarEvents.startTime, yesterday.toISOString()))
          .run();
        console.log(`Calendar: ${totalEvents} event(s) synced from ${icsUrls.length} calendar(s)`);
      }
    } catch (err) {
      console.warn("Calendar sync failed:", err);
    }
  }

  printSummary(stats);
  sqlite.close();
}

main().catch((err) => {
  console.error("Email parsing failed:", err);
  process.exit(1);
});
