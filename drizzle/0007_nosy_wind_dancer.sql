CREATE TABLE `calendar_events` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text,
	`start_time` text,
	`end_time` text,
	`location` text,
	`attendees` text,
	`calendar_source` text,
	`fetched_at` text
);
