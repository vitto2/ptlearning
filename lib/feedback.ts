import { tokenize, type ExerciseType } from "@/lib/answer-check";

export type FeedbackSource = {
  type: ExerciseType;
  options: { id: string; text: string }[] | null;
  passage: string | null;
  acceptedAnswers: readonly string[];
};

/** Texto da resposta certa, para mostrar no feedback. */
export function describeCorrectAnswer(exercise: FeedbackSource): string {
  const first = exercise.acceptedAnswers[0] ?? "";
  switch (exercise.type) {
    case "multiple_choice":
    case "fill_blank":
      return exercise.options?.find((o) => o.id === first)?.text ?? first;
    case "true_false":
      return first === "true" ? "Verdadeiro" : "Falso";
    case "identify_error":
      return tokenize(exercise.passage ?? "")[Number(first)] ?? first;
    default:
      return first;
  }
}
