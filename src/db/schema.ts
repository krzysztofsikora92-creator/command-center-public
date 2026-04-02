import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description"),
  client: text("client"),
  priority: text("priority", { enum: ["high", "medium", "low"] }),
  status: text("status", { enum: ["todo", "in_progress", "done"] }),
  source: text("source", {
    enum: ["email_inbox_1", "email_inbox_2", "meeting", "manual"],
  }),
  sourceRef: text("source_ref"),
  dueDate: text("due_date"),
  recurrence: text("recurrence", {
    enum: ["none", "weekly", "biweekly", "monthly"],
  }),
  recurrenceDayOfWeek: integer("recurrence_day_of_week"),
  sourceEmailId: text("source_email_id"),
  groupId: text("group_id"),
  groupLabel: text("group_label"),
  duplicateOf: text("duplicate_of"),

  createdAt: text("created_at"),
  updatedAt: text("updated_at"),
});

export const meetings = sqliteTable("meetings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  date: text("date"),
  attendees: text("attendees"),
  summary: text("summary"),
  transcriptPath: text("transcript_path"),
  client: text("client"),
  createdAt: text("created_at"),
});

export const newsItems = sqliteTable("news_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  source: text("source"),
  url: text("url"),
  summary: text("summary"),
  scrapedAt: text("scraped_at"),
});

export const processedEmails = sqliteTable("processed_emails", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  messageId: text("message_id").notNull().unique(),
  inbox: text("inbox").notNull(),
  subject: text("subject"),
  fromAddress: text("from_address"),
  result: text("result", {
    enum: [
      "extracted_tasks",
      "no_tasks",
      "extraction_error",
      "filtered_newsletter",
      "filtered_calendar",
      "filtered_notification",
      "filtered_autoreply",
      "filtered_meeting_join",
      "filtered_personal",
    ],
  }).notNull(),
  tasksCreated: integer("tasks_created").notNull().default(0),
  processedAt: text("processed_at"),
});

export const processedTranscripts = sqliteTable("processed_transcripts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  notionPageId: text("notion_page_id").notNull().unique(),
  meetingTitle: text("meeting_title"),
  meetingDate: text("meeting_date"),
  result: text("result", {
    enum: ["extracted_tasks", "no_tasks", "extraction_error"],
  }).notNull(),
  tasksCreated: integer("tasks_created").notNull().default(0),
  processedAt: text("processed_at"),
});

export const notes = sqliteTable("notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  content: text("content").notNull(),
  createdAt: text("created_at"),
  updatedAt: text("updated_at"),
});

export const systemStatus = sqliteTable("system_status", {
  key: text("key").primaryKey(),
  value: text("value"),
  updatedAt: text("updated_at"),
});

export const emailMetadata = sqliteTable("email_metadata", {
  id: text("id").primaryKey(), // message-id from email
  fromAddress: text("from_address"),
  fromName: text("from_name"),
  subject: text("subject"),
  receivedAt: text("received_at"),
  bodyPreview: text("body_preview"), // first 500 chars of body
  taskIds: text("task_ids"), // JSON array of task IDs
});

export const clientProfiles = sqliteTable("client_profiles", {
  id: text("id").primaryKey(), // client name, e.g. "Acme Corp"
  keyContacts: text("key_contacts"), // JSON array: [{"name":"Sarah","role":"Marketing Manager"},...]
  currentFocus: text("current_focus"),
  notes: text("notes"),
  updatedAt: text("updated_at"),
});

export const calendarEvents = sqliteTable("calendar_events", {
  id: text("id").primaryKey(), // Google Calendar event ID
  title: text("title"),
  startTime: text("start_time"), // ISO datetime
  endTime: text("end_time"), // ISO datetime
  location: text("location"),
  attendees: text("attendees"), // JSON array of email strings
  calendarSource: text("calendar_source"),
  fetchedAt: text("fetched_at"),
});
