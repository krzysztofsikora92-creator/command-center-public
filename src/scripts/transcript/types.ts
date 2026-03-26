import type { ExtractedTask } from "../email/types";

export type { ExtractedTask };

export interface FetchedTranscript {
  notionPageId: string;
  meetingTitle: string;
  date: string | null;
  participants: string;
  transcript: string;
  actionItems: string;
}

export interface ExtractedMeeting {
  summary: string;
  tasks: ExtractedTask[];
}

export type TranscriptProcessedResult =
  | "extracted_tasks"
  | "no_tasks"
  | "extraction_error";
