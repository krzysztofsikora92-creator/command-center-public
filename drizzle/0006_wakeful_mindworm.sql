CREATE TABLE `email_metadata` (
	`id` text PRIMARY KEY NOT NULL,
	`from_address` text,
	`from_name` text,
	`subject` text,
	`received_at` text,
	`body_preview` text,
	`task_ids` text
);
--> statement-breakpoint
ALTER TABLE `tasks` ADD `source_email_id` text;