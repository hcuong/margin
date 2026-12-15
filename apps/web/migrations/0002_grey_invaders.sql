CREATE TABLE `card_states` (
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`card_id` text NOT NULL,
	`due` integer NOT NULL,
	`stability` real NOT NULL,
	`difficulty` real NOT NULL,
	`state` integer NOT NULL,
	`status` text NOT NULL,
	`scheduled_days` integer NOT NULL,
	`learning_step` integer NOT NULL,
	`reps` integer NOT NULL,
	`lapses` integer NOT NULL,
	`last_review` integer,
	`first_day` text NOT NULL,
	PRIMARY KEY(`user_id`, `course_id`, `card_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`course_id`,`card_id`) REFERENCES `cards`(`course_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `card_states_due` ON `card_states` (`user_id`,`course_id`,`due`);--> statement-breakpoint
CREATE INDEX `card_states_first_day` ON `card_states` (`user_id`,`course_id`,`first_day`);--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`card_id` text NOT NULL,
	`reviewed_at` integer NOT NULL,
	`day` text NOT NULL,
	`rating` integer NOT NULL,
	`answer` text,
	`duration_ms` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `reviews_user_course_day` ON `reviews` (`user_id`,`course_id`,`day`);--> statement-breakpoint
CREATE INDEX `reviews_card` ON `reviews` (`course_id`,`card_id`);