CREATE TYPE "public"."exercise_type" AS ENUM('multiple_choice', 'true_false', 'fill_blank', 'identify_error', 'rewrite', 'flag');--> statement-breakpoint
CREATE TYPE "public"."session_kind" AS ENUM('lesson', 'review', 'flag');--> statement-breakpoint
CREATE TABLE "attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"exercise_id" integer NOT NULL,
	"room_id" integer NOT NULL,
	"session_kind" "session_kind" NOT NULL,
	"answer" text NOT NULL,
	"correct" boolean NOT NULL,
	"time_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"room_id" integer NOT NULL,
	"position" integer NOT NULL,
	"type" "exercise_type" NOT NULL,
	"prompt" text NOT NULL,
	"passage" text,
	"options" jsonb,
	"accepted_answers" jsonb NOT NULL,
	"explanation" text NOT NULL,
	"hint" text,
	"difficulty" smallint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "exercises_key_unique" UNIQUE("key"),
	CONSTRAINT "exercises_difficulty_range" CHECK ("exercises"."difficulty" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "review_queue" (
	"exercise_id" integer PRIMARY KEY NOT NULL,
	"box" smallint NOT NULL,
	"due_on" date NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_queue_box_range" CHECK ("review_queue"."box" between 0 and 4)
);
--> statement-breakpoint
CREATE TABLE "room_progress" (
	"room_id" integer PRIMARY KEY NOT NULL,
	"lesson_completed_at" timestamp with time zone,
	"flag_captured_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"score" smallint
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"track_id" integer NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"rule_summary" text NOT NULL,
	"flag_concept" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "rooms_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_days" (
	"day" date PRIMARY KEY NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"exercises_done" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracks" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "tracks_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_queue" ADD CONSTRAINT "review_queue_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_progress" ADD CONSTRAINT "room_progress_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "attempts_one_lesson_answer_per_exercise" ON "attempts" USING btree ("exercise_id") WHERE "attempts"."session_kind" = 'lesson';--> statement-breakpoint
CREATE INDEX "attempts_room_idx" ON "attempts" USING btree ("room_id");--> statement-breakpoint
CREATE INDEX "attempts_exercise_idx" ON "attempts" USING btree ("exercise_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exercises_room_position_key" ON "exercises" USING btree ("room_id","position");--> statement-breakpoint
CREATE INDEX "review_queue_due_idx" ON "review_queue" USING btree ("due_on");--> statement-breakpoint
CREATE UNIQUE INDEX "rooms_track_position_key" ON "rooms" USING btree ("track_id","position");