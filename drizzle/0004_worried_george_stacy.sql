CREATE TABLE `attendance` (
	`club_id` text NOT NULL,
	`lesson_date` text NOT NULL,
	`student` text NOT NULL,
	`application_id` text NOT NULL,
	`status` text NOT NULL,
	PRIMARY KEY(`club_id`, `lesson_date`, `student`),
	FOREIGN KEY (`club_id`) REFERENCES `clubs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`application_id`) REFERENCES `club_requests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `parent_students` (
	`parent_id` text NOT NULL,
	`student_id` text NOT NULL,
	PRIMARY KEY(`parent_id`, `student_id`),
	FOREIGN KEY (`parent_id`) REFERENCES `role_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`student_id`) REFERENCES `role_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `role_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`code_hash` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`legacy_student` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `role_accounts_code_hash_unique` ON `role_accounts` (`code_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `role_accounts_legacy_student_unique` ON `role_accounts` (`legacy_student`);--> statement-breakpoint
CREATE TABLE `role_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `role_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `role_sessions_expiry` ON `role_sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `role_sessions_account` ON `role_sessions` (`account_id`);--> statement-breakpoint
CREATE TABLE `site_contacts` (
	`id` text PRIMARY KEY NOT NULL,
	`phone` text NOT NULL,
	`whatsapp` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `teacher_clubs` (
	`account_id` text NOT NULL,
	`club_id` text NOT NULL,
	PRIMARY KEY(`account_id`, `club_id`),
	FOREIGN KEY (`account_id`) REFERENCES `role_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`club_id`) REFERENCES `clubs`(`id`) ON UPDATE no action ON DELETE no action
);
