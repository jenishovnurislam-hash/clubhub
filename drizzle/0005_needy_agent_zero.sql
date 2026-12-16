CREATE TABLE `admin_password` (
	`id` integer PRIMARY KEY NOT NULL,
	`password_hash` text NOT NULL,
	`setup_digest` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`bucket` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `login_attempts_expiry` ON `login_attempts` (`expires_at`);--> statement-breakpoint
CREATE TABLE `password_setups` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`account_id` text,
	`proof` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `role_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `password_setups_expiry` ON `password_setups` (`expires_at`);--> statement-breakpoint
CREATE INDEX `password_setups_account` ON `password_setups` (`account_id`);--> statement-breakpoint
ALTER TABLE `role_accounts` ADD `password_hash` text;