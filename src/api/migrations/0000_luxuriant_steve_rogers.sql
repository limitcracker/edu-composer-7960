CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`pin` text NOT NULL,
	`lesson_title` text NOT NULL,
	`lesson_json` text NOT NULL,
	`published_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rooms_pin_unique` ON `rooms` (`pin`);--> statement-breakpoint
CREATE TABLE `students` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`name` text NOT NULL,
	`current_index` integer DEFAULT 0 NOT NULL,
	`scores` text DEFAULT '{}' NOT NULL,
	`joined_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL,
	`finished` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
