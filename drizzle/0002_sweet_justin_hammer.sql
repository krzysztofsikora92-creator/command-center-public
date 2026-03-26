CREATE TABLE `processed_transcripts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`notion_page_id` text NOT NULL,
	`meeting_title` text,
	`meeting_date` text,
	`result` text NOT NULL,
	`tasks_created` integer DEFAULT 0 NOT NULL,
	`processed_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `processed_transcripts_notion_page_id_unique` ON `processed_transcripts` (`notion_page_id`);