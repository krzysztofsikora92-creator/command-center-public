import { inArray } from "drizzle-orm";
import { processedEmails } from "../../db/schema";
import type { FetchedEmail } from "./types";

export interface DeduplicationResult {
  newEmails: FetchedEmail[];
  alreadyProcessed: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DrizzleDB = { select: (...args: any[]) => any };

export function deduplicateEmails(
  db: DrizzleDB,
  emails: FetchedEmail[],
): DeduplicationResult {
  if (emails.length === 0) {
    return { newEmails: [], alreadyProcessed: 0 };
  }

  const messageIds = emails.map((e) => e.messageId);

  const existing = db
    .select({ messageId: processedEmails.messageId })
    .from(processedEmails)
    .where(inArray(processedEmails.messageId, messageIds))
    .all() as { messageId: string }[];

  const existingSet = new Set(existing.map((r) => r.messageId));
  const newEmails = emails.filter((e) => !existingSet.has(e.messageId));

  return {
    newEmails,
    alreadyProcessed: emails.length - newEmails.length,
  };
}
