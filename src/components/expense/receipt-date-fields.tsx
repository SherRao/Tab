import { useId, useState, type RefObject } from "react";
import { Field } from "@/components/ui/field";
import { expense } from "@/content/en/expense";

const copy = expense.editor;

/**
 * Optional purchase date and time. The time needs a date, so leaving the date
 * blank clears it. That waits for blur: Chrome blanks the value for a moment
 * while a day or month is retyped ("05" over "04").
 */
export function ReceiptDateFields({
  date,
  time,
  onChange,
  dateRef,
  timeRef,
}: {
  /** `YYYY-MM-DD`, or blank. */
  date: string;
  /** `HH:MM`, or blank. */
  time: string;
  onChange: (next: { date: string; time: string }) => void;
  /** The inputs, so saving can tell a partly typed value (`badInput`) from a blank one. */
  dateRef: RefObject<HTMLInputElement | null>;
  timeRef: RefObject<HTMLInputElement | null>;
}) {
  const id = useId();
  // Remounts the time input when the date is cleared. A partly typed time already
  // reads as blank, so setting its value wouldn't remove what was typed.
  const [timeKey, setTimeKey] = useState(0);
  return (
    // Stacked on phones, where a half-width date input cuts off its year.
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={copy.occurredOn} htmlFor={`${id}-date`}>
        <input
          ref={dateRef}
          id={`${id}-date`}
          type="date"
          value={date}
          onChange={(e) => onChange({ date: e.target.value, time })}
          onBlur={(e) => {
            if (e.target.value || e.target.validity.badInput) return;
            onChange({ date: "", time: "" });
            setTimeKey((key) => key + 1);
          }}
          className="input-ink mt-1.5"
        />
      </Field>
      <Field label={copy.occurredTime} htmlFor={`${id}-time`}>
        <input
          key={timeKey}
          ref={timeRef}
          id={`${id}-time`}
          type="time"
          value={time}
          disabled={!date}
          onChange={(e) => onChange({ date, time: e.target.value })}
          className="input-ink mt-1.5 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </Field>
    </div>
  );
}
