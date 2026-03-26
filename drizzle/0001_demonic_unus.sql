CREATE TABLE `processed_emails` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`message_id` text NOT NULL,
	`inbox` text NOT NULL,
	`subject` text,
	`from_address` text,
	`result` text NOT NULL,
	`tasks_created` integer DEFAULT 0 NOT NULL,
	`processed_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `processed_emails_message_id_unique` ON `processed_emails` (`message_id`);