CREATE TABLE `club_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`student` text NOT NULL,
	`club` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`name` text NOT NULL,
	`grade` text NOT NULL,
	`note` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`club`) REFERENCES `clubs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `requests_student` ON `club_requests` (`student`,`created`);--> statement-breakpoint
CREATE INDEX `requests_queue` ON `club_requests` (`status`,`created`);--> statement-breakpoint
CREATE UNIQUE INDEX `requests_pending` ON `club_requests` (`student`,`club`) WHERE status='pending';