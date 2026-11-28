import { z } from "zod";
import { LESSON_SIZE } from "@/config/study";
import { tokenize } from "@/lib/answer-check";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEY = /^[a-z0-9]+(?:\.[a-z0-9-]+)+$/;
const OPTION_ID = /^[a-z0-9]+$/;

/** Texto sem espaços nas pontas e em NFC, para bater com o que o teclado digita. */
const text = z
  .string()
  .trim()
  .min(1, "texto vazio")
  .transform((value) => value.normalize("NFC"));

const difficulty = z.number().int().min(1).max(3);

const shared = {
  key: z.string().regex(KEY, "use uma chave como lingua.acentuacao.01"),
  prompt: text,
  explanation: text,
  hint: text.optional(),
  difficulty,
};

const option = z.object({
  id: z.string().regex(OPTION_ID, "identificador de opção inválido"),
  text,
});

const multipleChoice = z.object({
  ...shared,
  type: z.literal("multiple_choice"),
  options: z.array(option).min(2).max(5),
  acceptedAnswers: z.array(z.string().regex(OPTION_ID)).length(1),
});

const fillBlank = z.object({
  ...shared,
  type: z.literal("fill_blank"),
  options: z.array(option).min(2).max(5),
  acceptedAnswers: z.array(z.string().regex(OPTION_ID)).length(1),
});

const trueFalse = z.object({
  ...shared,
  type: z.literal("true_false"),
  acceptedAnswers: z.array(z.enum(["true", "false"])).length(1),
});

const identifyError = z.object({
  ...shared,
  type: z.literal("identify_error"),
  passage: text,
  acceptedAnswers: z.array(z.string().regex(/^\d+$/)).length(1),
});

const rewrite = z.object({
  ...shared,
  type: z.literal("rewrite"),
  passage: text,
  acceptedAnswers: z.array(text).min(1).max(10),
});

const flag = z.object({
  ...shared,
  type: z.literal("flag"),
  acceptedAnswers: z.array(text).min(1).max(10),
});

export const exerciseSchema = z.discriminatedUnion("type", [
  multipleChoice,
  fillBlank,
  trueFalse,
  identifyError,
  rewrite,
  flag,
]);

export const roomSchema = z
  .object({
    slug: z.string().regex(SLUG, "slug inválido: use letras minúsculas e hífens"),
    track: z.string().regex(SLUG, "trilha inválida"),
    position: z.number().int().min(1),
    title: text,
    ruleSummary: text,
    flagConcept: text,
    exercises: z.array(exerciseSchema),
  })
  .superRefine((room, ctx) => {
    const lessons = room.exercises.filter((e) => e.type !== "flag");
    const flags = room.exercises.filter((e) => e.type === "flag");

    if (lessons.length < LESSON_SIZE.min || lessons.length > LESSON_SIZE.max) {
      ctx.addIssue({
        code: "custom",
        path: ["exercises"],
        message: `a lição precisa ter de ${LESSON_SIZE.min} a ${LESSON_SIZE.max} perguntas (tem ${lessons.length})`,
      });
    }
    if (flags.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["exercises"],
        message: "a sala precisa de exatamente uma bandeira",
      });
    }
    if (room.exercises.at(-1)?.type !== "flag") {
      ctx.addIssue({
        code: "custom",
        path: ["exercises"],
        message: "a bandeira precisa ser a última pergunta da sala",
      });
    }

    room.exercises.forEach((exercise, index) => {
      if (
        exercise.type === "multiple_choice" ||
        exercise.type === "fill_blank"
      ) {
        const ids = new Set(exercise.options.map((o) => o.id));
        if (ids.size !== exercise.options.length) {
          ctx.addIssue({
            code: "custom",
            path: ["exercises", index, "options"],
            message: "identificadores de opção repetidos",
          });
        }
        exercise.acceptedAnswers.forEach((accepted) => {
          if (!ids.has(accepted)) {
            ctx.addIssue({
              code: "custom",
              path: ["exercises", index, "acceptedAnswers"],
              message: `a resposta "${accepted}" não existe nas opções`,
            });
          }
        });
      }

      if (exercise.type === "identify_error") {
        const wordCount = tokenize(exercise.passage).length;
        if (Number(exercise.acceptedAnswers[0]) >= wordCount) {
          ctx.addIssue({
            code: "custom",
            path: ["exercises", index, "acceptedAnswers"],
            message: `o índice ${exercise.acceptedAnswers[0]} não existe na frase (tem ${wordCount} palavras)`,
          });
        }
      }
    });

    const seen = new Set<string>();
    room.exercises.forEach((exercise, index) => {
      if (seen.has(exercise.key)) {
        ctx.addIssue({
          code: "custom",
          path: ["exercises", index, "key"],
          message: `chave repetida na sala: ${exercise.key}`,
        });
      }
      seen.add(exercise.key);
    });
  });

export const tracksFileSchema = z
  .array(
    z.object({
      slug: z.string().regex(SLUG, "slug inválido"),
      name: text,
      position: z.number().int().min(1),
    }),
  )
  .min(1);

export type ExerciseContent = z.infer<typeof exerciseSchema>;
export type RoomContent = z.infer<typeof roomSchema>;
export type TrackContent = z.infer<typeof tracksFileSchema>[number];
