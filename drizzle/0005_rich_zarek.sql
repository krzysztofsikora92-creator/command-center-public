CREATE TABLE `client_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`key_contacts` text,
	`current_focus` text,
	`notes` text,
	`updated_at` text
);
--> statement-breakpoint
CREATE TABLE `system_status` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text,
	`updated_at` text
);
--> statement-breakpoint
ALTER TABLE `tasks` ADD `recurrence` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `recurrence_day_of_week` integer;