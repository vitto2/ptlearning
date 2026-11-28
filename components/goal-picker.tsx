"use client";

import { useState, useTransition } from "react";
import { setDailyGoalAction } from "@/app/actions";
import { DAILY_GOAL_OPTIONS_XP } from "@/config/xp";

export function GoalPicker({ current }: { current: number }) {
  const [goal, setGoal] = useState(current);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function choose(value: number) {
    setGoal(value);
    setMessage(null);
    startTransition(async () => {
      const result = await setDailyGoalAction(value);
      setMessage(result.ok ? "Meta salva." : result.error);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Meta diária em XP" className="grid grid-cols-2 gap-3">
        {DAILY_GOAL_OPTIONS_XP.map((value) => {
          const selected = goal === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={pending}
              onClick={() => choose(value)}
              className={`h-14 rounded-2xl border-2 text-lg font-semibold transition ${
                selected
                  ? "border-teal-600 bg-teal-50 text-teal-900"
                  : "border-stone-300 bg-white text-stone-800"
              }`}
            >
              {value} XP
            </button>
          );
        })}
      </div>
      {message ? <p role="status" className="text-sm text-stone-600">{message}</p> : null}
    </div>
  );
}
