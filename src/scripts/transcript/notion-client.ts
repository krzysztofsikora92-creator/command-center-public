import { Client } from "@notionhq/client";
import type { FetchedTranscript } from "./types";

const DATA_SOURCE_ID = "97e49cb4-700e-4bb6-ad92-f8b268ce6469";

export function createNotionClient(apiKey: string): Client {
  return new Client({ auth: apiKey });
}

export async function fetchUnprocessedTranscripts(
  client: Client,
): Promise<FetchedTranscript[]> {
  const transcripts: FetchedTranscript[] = [];
  let cursor: string | undefined;

  do {
    // No Processed filter here — we rely on the local processed_transcripts
    // table for dedup so that Make.com checking the flag doesn't block us.
    const response = await client.dataSources.query({
      data_source_id: DATA_SOURCE_ID,
      start_cursor: cursor,
    });

    for (const page of response.results) {
      if (!("properties" in page)) continue;
      const props = page.properties;

      const title = extractTitle(props["Meeting Title"]);
      const date = extractDate(props["Date"]);
      const participants = extractRichText(props["Participants"]);
      const transcript = extractRichText(props["Transcript"]);
      const actionItems = extractRichText(props["Action Items"]);

      transcripts.push({
        notionPageId: page.id,
        meetingTitle: title,
        date,
        participants,
        transcript,
        actionItems,
      });
    }

    cursor = response.has_more
      ? (response.next_cursor ?? undefined)
      : undefined;
  } while (cursor);

  return transcripts;
}

export async function fetchTranscriptById(
  client: Client,
  pageId: string,
): Promise<FetchedTranscript | null> {
  const page = await client.pages.retrieve({ page_id: pageId });
  if (!("properties" in page)) return null;

  const props = page.properties;
  return {
    notionPageId: page.id,
    meetingTitle: extractTitle(props["Meeting Title"]),
    date: extractDate(props["Date"]),
    participants: extractRichText(props["Participants"]),
    transcript: extractRichText(props["Transcript"]),
    actionItems: extractRichText(props["Action Items"]),
  };
}

export async function markTranscriptProcessed(
  client: Client,
  pageId: string,
): Promise<void> {
  await client.pages.update({
    page_id: pageId,
    properties: {
      Processed: { checkbox: true },
    },
  });
}

// ── Property extractors ──

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractTitle(prop: any): string {
  if (prop?.type === "title" && Array.isArray(prop.title)) {
    return prop.title.map((t: { plain_text: string }) => t.plain_text).join("");
  }
  return "";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractRichText(prop: any): string {
  if (prop?.type === "rich_text" && Array.isArray(prop.rich_text)) {
    return prop.rich_text
      .map((t: { plain_text: string }) => t.plain_text)
      .join("");
  }
  return "";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractDate(prop: any): string | null {
  if (prop?.type === "date" && prop.date?.start) {
    return prop.date.start;
  }
  return null;
}
