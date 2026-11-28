import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const exerciseType = pgEnum("exercise_type", [
  "multiple_choice",
  "true_false",
  "fill_blank",
  "identify_error",
  "rewrite",
  "flag",
]);

export const sessionKind = pgEnum("session_kind", ["lesson", "review", "flag"]);

export type ExerciseOption = { id: string; text: string };

export const tracks = pgTable("tracks", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  position: integer("position").notNull(),
  active: boolean("active").notNull().default(true),
});

export const rooms = pgTable(
  "rooms",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    ruleSummary: text("rule_summary").notNull(),
    flagConcept: text("flag_concept").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [uniqueIndex("rooms_track_position_key").on(t.trackId, t.position)],
);

export const exercises = pgTable(
  "exercises",
  {
    id: serial("id").primaryKey(),
    key: text("key").notNull().unique(),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id),
    position: integer("position").notNull(),
    type: exerciseType("type").notNull(),
    prompt: text("prompt").notNull(),
    passage: text("passage"),
    options: jsonb("options").$type<ExerciseOption[] | null>(),
    acceptedAnswers: jsonb("accepted_answers").$type<string[]>().notNull(),
    explanation: text("explanation").notNull(),
    hint: text("hint"),
    difficulty: smallint("difficulty").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [
    uniqueIndex("exercises_room_position_key").on(t.roomId, t.position),
    check("exercises_difficulty_range", sql`${t.difficulty} between 1 and 3`),
  ],
);

export const attempts = pgTable(
  "attempts",
  {
    id: serial("id").primaryKey(),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id),
    sessionKind: sessionKind("session_kind").notNull(),
    answer: text("answer").notNull(),
    correct: boolean("correct").notNull(),
    timeMs: integer("time_ms"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Cada pergunta da lição é respondida uma vez. O banco barra o duplo envio.
    uniqueIndex("attempts_one_lesson_answer_per_exercise")
      .on(t.exerciseId)
      .where(sql`${t.sessionKind} = 'lesson'`),
    index("attempts_room_idx").on(t.roomId),
    index("attempts_exercise_idx").on(t.exerciseId),
  ],
);

export const reviewQueue = pgTable(
  "review_queue",
  {
    exerciseId: integer("exercise_id")
      .primaryKey()
      .references(() => exercises.id),
    box: smallint("box").notNull(),
    dueOn: date("due_on", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("review_queue_due_idx").on(t.dueOn),
    check("review_queue_box_range", sql`${t.box} between 0 and 4`),
  ],
);

export const roomProgress = pgTable("room_progress", {
  roomId: integer("room_id")
    .primaryKey()
    .references(() => rooms.id),
  lessonCompletedAt: timestamp("lesson_completed_at", { withTimezone: true }),
  flagCapturedAt: timestamp("flag_captured_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  score: smallint("score"),
});

export const studyDays = pgTable("study_days", {
  day: date("day", { mode: "string" }).primaryKey(),
  xp: integer("xp").notNull().default(0),
  exercisesDone: integer("exercises_done").notNull().default(0),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});
