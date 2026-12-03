import { parseDate } from "@internationalized/date";
import { radEventListeners } from "rad-event-listeners";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { getMonthNames } from "#/shared/components/date-time-pickers/date-picker/lib";
import type { IsoDate } from "#/shared/components/date-time-pickers/date-picker/lib";
import { AutocompleteField, TextField } from "#/shared/components/text-field";

import * as copy from "./copy";

const bem = BEMHelper("imprecise-date-picker");
const months = getMonthNames().map((label, index) => ({ value: String(index + 1), label }));
const yearPattern = "(?!0000)[0-9]{4}";
const validYear = /^(?!0000)[0-9]{4}$/;

export type DatePrecision = "month" | "quarter" | "year";

export interface ImpreciseDatePickerProps {
  precision: DatePrecision;
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onValueChange?: (value: IsoDate | null) => void;
  label?: string;
  name?: string;
  form?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  className?: string;
}

interface DateParts {
  year: string;
  period: string;
}

interface DateDraft extends DateParts {
  value: IsoDate | null;
  precision: DatePrecision;
}

function getParts(value: IsoDate | null, precision: DatePrecision): DateParts {
  if (value === null) return { year: "", period: "" };

  const date = parseDate(value);
  const month = precision === "quarter" ? Math.floor((date.month - 1) / 3) * 3 + 1 : date.month;
  return { year: String(date.year).padStart(4, "0"), period: String(month) };
}

function getValue(parts: DateParts, precision: DatePrecision): IsoDate | null {
  if (!validYear.test(parts.year) || (precision !== "year" && parts.period === "")) return null;
  const month = precision === "year" ? "01" : parts.period.padStart(2, "0");
  return `${parts.year}-${month}-01`;
}

export function ImpreciseDatePicker({
  precision,
  value,
  defaultValue = null,
  onValueChange,
  label = copy.date,
  name,
  form,
  disabled,
  required,
  error,
  className,
}: ImpreciseDatePickerProps) {
  const messageId = useId();
  const yearRef = useRef<HTMLInputElement>(null);
  const controlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const selectedValue = controlled ? value : uncontrolledValue;
  const [draft, setDraft] = useState<DateDraft | null>(null);
  const [yearBlurred, setYearBlurred] = useState(false);
  if (draft && (draft.value !== selectedValue || draft.precision !== precision)) {
    setDraft(null);
    setYearBlurred(false);
  }
  const parts =
    draft?.value === selectedValue && draft.precision === precision
      ? draft
      : getParts(selectedValue, precision);
  const yearRequired = required || (precision !== "year" && parts.period !== "");
  const periodRequired = required || parts.year !== "";
  const yearError =
    yearBlurred && (parts.year !== "" || yearRequired) && !validYear.test(parts.year)
      ? copy.invalidYear
      : undefined;
  const message = error || yearError;
  const formValue = getValue(parts, precision);

  const restoreAfterReset = useEffectEvent((event: Event) => {
    const input = yearRef.current;
    if (event.defaultPrevented || !input || event.target !== input.form) return;
    const restored = controlled ? selectedValue : defaultValue;
    const restoredParts = getParts(restored, precision);
    if (!controlled) setUncontrolledValue(restored);
    setDraft(null);
    setYearBlurred(false);
    input.value = restoredParts.year;
  });

  useEffect(() => {
    const eventRoot = yearRef.current?.getRootNode();
    if (!eventRoot) return undefined;
    const pending = new Set<number>();
    const unsubscribe = radEventListeners(eventRoot, {
      reset: [
        (event) => {
          if (event.target !== yearRef.current?.form) return;
          // Wait for cancellation and the browser's native reset before restoring React state.
          const timer = window.setTimeout(() => {
            pending.delete(timer);
            restoreAfterReset(event);
          }, 0);
          pending.add(timer);
        },
        true,
      ],
    });
    return () => {
      unsubscribe();
      for (const timer of pending) window.clearTimeout(timer);
    };
  }, []);

  function updateParts(next: DateParts) {
    const nextValue = getValue(next, precision);

    // Keep partial entries when the parent echoes null for an incomplete date.
    if (!controlled) setUncontrolledValue(nextValue);
    setDraft({ ...next, value: nextValue, precision });
    onValueChange?.(nextValue);
  }

  return (
    <fieldset {...bem({ modifiers: precision, extra: className })}>
      <legend {...bem({ element: "legend" })}>{label}</legend>
      {precision !== "year" && (
        <AutocompleteField
          key={precision}
          label={precision === "month" ? copy.month : copy.quarter}
          placeholder={precision === "month" ? copy.chooseMonth : copy.chooseQuarter}
          options={precision === "month" ? months : copy.quarters}
          value={parts.period}
          onValueChange={(period) => updateParts({ ...parts, period })}
          form={form}
          disabled={disabled}
          required={periodRequired}
        />
      )}
      <TextField
        {...bem({ element: "year" })}
        label={copy.year}
        value={parts.year}
        ref={yearRef}
        form={form}
        onChange={(event) => updateParts({ ...parts, year: event.currentTarget.value })}
        onBlur={() => setYearBlurred(true)}
        onInvalid={() => setYearBlurred(true)}
        inputMode="numeric"
        pattern={yearPattern}
        placeholder={copy.yearFormat}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        disabled={disabled}
        required={yearRequired}
      />
      <p {...bem({ element: "message" })} id={messageId} aria-live="polite">
        {message}
      </p>
      {name && (
        <input type="hidden" name={name} form={form} value={formValue ?? ""} disabled={disabled} />
      )}
    </fieldset>
  );
}
