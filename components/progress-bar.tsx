export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-3 w-full overflow-hidden rounded-full bg-stone-200"
    >
      <div
        className="h-full rounded-full bg-teal-600 transition-all duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
