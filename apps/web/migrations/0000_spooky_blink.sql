CREATE TABLE `cards` (
	`course_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`word` text NOT NULL,
	`meaning` text NOT NULL,
	`example` text NOT NULL,
	`example_word` text NOT NULL,
	`meaning_word` text,
	`translation` text,
	`ipa` text,
	`word_audio` text,
	`meaning_audio` text,
	`example_audio` text,
	`image` text,
	`hidden` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`course_id`, `id`),
	FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `cards_course_hidden_position` ON `cards` (`course_id`,`hidden`,`position`);--> statement-breakpoint
CREATE TABLE `courses` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`language` text NOT NULL,
	`translation` text,
	`license` text NOT NULL,
	`test_only` integer NOT NULL,
	`format` integer NOT NULL,
	`imported_at` integer NOT NULL
);
