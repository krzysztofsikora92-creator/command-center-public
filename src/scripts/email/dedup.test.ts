import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { deduplicateEmails } from "./dedup";
import { processedEmails } from "../../db/schema";
import type { FetchedEmail, EmailHeaders } from "./types";

const NULL_HEADERS: EmailHeaders = {
  listUnsubscribe: null,
  autoSubmitted: null,
  xAutoResponseSuppress: null,
  xMailer: null,
  contentType: "text/plain",
};

function makeEmail(id: string): FetchedEmail {
  return {
    messageId: id,
    subject: `Subject for ${id}`,
    from: "sender@example.com",
    to: "me@example.com",
    cc: "",
    body: "Email body.",
    date: new Date(),
    headers: NULL_HEADERS,
  };
}

let sqlite: ReturnType<typeof Database>;
let db: ReturnType<typeof drizzle>;

beforeEach(() => {
  sqlite = new Database(":memory:");
  db = drizzle(sqlite);
  migrate(db, { migrationsFolder: "./drizzle" });
});

afterEach(() => {
  sqlite.close();
});

describe("deduplicateEmails", () => {
  it("passes all emails when none are processed", () => {
    const emails = Array.from({ length: 10 }, (_, i) => makeEmail(`msg-${i}`));
    const result = deduplicateEmails(db, emails);
    expect(result.newEmails).toHaveLength(10);
    expect(result.alreadyProcessed).toBe(0);
  });

  it("skips emails already in processed_emails", () => {
    const now = new Date().toISOString();
    for (let i = 0; i < 4; i++) {
      db.insert(processedEmails)
        .values({
          messageId: `msg-${i}`,
          inbox: "email_inbox_1",
          subject: `Subject ${i}`,
          fromAddress: "sender@example.com",
          result: "no_tasks",
          tasksCreated: 0,
          processedAt: now,
        })
        .run();
    }

    const emails = Array.from({ length: 10 }, (_, i) => makeEmail(`msg-${i}`));
    const result = deduplicateEmails(db, emails);
    expect(result.newEmails).toHaveLength(6);
    expect(result.alreadyProcessed).toBe(4);
    expect(
      result.newEmails.every((e) => Number(e.messageId.split("-")[1]) >= 4),
    ).toBe(true);
  });

  it("returns zero when all emails are already processed", () => {
    const now = new Date().toISOString();
    for (let i = 0; i < 10; i++) {
      db.insert(processedEmails)
        .values({
          messageId: `msg-${i}`,
          inbox: "email_inbox_1",
          subject: `Subject ${i}`,
          fromAddress: "sender@example.com",
          result: "extracted_tasks",
          tasksCreated: 1,
          processedAt: now,
        })
        .run();
    }

    const emails = Array.from({ length: 10 }, (_, i) => makeEmail(`msg-${i}`));
    const result = deduplicateEmails(db, emails);
    expect(result.newEmails).toHaveLength(0);
    expect(result.alreadyProcessed).toBe(10);
  });

  it("skips cross-inbox duplicates (same message_id from inbox_2 already processed via inbox_1)", () => {
    const now = new Date().toISOString();
    db.insert(processedEmails)
      .values({
        messageId: "msg-shared",
        inbox: "email_inbox_1",
        subject: "Shared email",
        fromAddress: "sender@example.com",
        result: "extracted_tasks",
        tasksCreated: 2,
        processedAt: now,
      })
      .run();

    const emails = [makeEmail("msg-shared"), makeEmail("msg-unique")];
    const result = deduplicateEmails(db, emails);
    expect(result.newEmails).toHaveLength(1);
    expect(result.newEmails[0].messageId).toBe("msg-unique");
    expect(result.alreadyProcessed).toBe(1);
  });
});
