import { inArray } from "drizzle-orm";
import { processedTranscripts } from "../../db/schema";
import type { FetchedTranscript } from "./types";

export interface DeduplicationResult {
  newTranscripts: FetchedTranscript[];
  alreadyProcessed: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DrizzleDB = { select: (...args: any[]) => any };

export function deduplicateTranscripts(
  db: DrizzleDB,
  transcripts: FetchedTranscript[],
): DeduplicationResult {
  if (transcripts.length === 0) {
    return { newTranscripts: [], alreadyProcessed: 0 };
  }

  const pageIds = transcripts.map((t) => t.notionPageId);

  const existing = db
    .select({ notionPageId: processedTranscripts.notionPageId })
    .from(processedTranscripts)
    .where(inArray(processedTranscripts.notionPageId, pageIds))
    .all() as { notionPageId: string }[];

  const existingSet = new Set(existing.map((r) => r.notionPageId));
  const newTranscripts = transcripts.filter(
    (t) => !existingSet.has(t.notionPageId),
  );

  return {
    newTranscripts,
    alreadyProcessed: transcripts.length - newTranscripts.length,
  };
}
