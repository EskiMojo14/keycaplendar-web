import { parseDate } from "@internationalized/date";
import { useId, useState } from "react";
import type { ReactNode, Ref } from "react";
import BEMHelper from "react-bem-helper";

import { getMonthNames } from "#/shared/components/date-time-pickers/date-picker/lib";
import type { IsoDate } from "#/shared/components/date-time-pickers/date-picker/lib";
import { FieldRequirementScope } from "#/shared/components/field-requirements";
import { AutocompleteField, TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field";

import * as copy from "./copy";

const bem = BEMHelper("imprecise-date-picker");
const months = getMonthNames().map((label, index) => ({ value: String(index + 1), label }));
const yearPattern = "(?!0000)[0-9]{4}";
const validYear = /^(?!0000)[0-9]{4}$/;

export type DatePrecision = "month" | "quarter" | "year";

export interface ImpreciseDatePickerProps {
  precision: DatePrecision;
  value: IsoDate | null;
  onValueChange: (value: IsoDate | null) => void;
  /** Receives the first visible input: the month or quarter field, or the year field. */
  ref?: Ref<HTMLInputElement>;
  label?: string;
  leadingIcon?: ReactNode;
  textFieldVariant?: SingleLineTextFieldProps["variant"];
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
  onValueChange,
  ref,
  label = copy.date,
  leadingIcon,
  textFieldVariant,
  disabled,
  required,
  error,
  className,
}: ImpreciseDatePickerProps) {
  const messageId = useId();
  const [draft, setDraft] = useState<DateDraft | null>(null);
  const [yearBlurred, setYearBlurred] = useState(false);
  if (draft && (draft.value !== value || draft.precision !== precision)) {
    setDraft(null);
    setYearBlurred(false);
  }
  const parts =
    draft?.value === value && draft.precision === precision ? draft : getParts(value, precision);
  const yearRequired = required || (precision !== "year" && parts.period !== "");
  const periodRequired = required || parts.year !== "";
  const yearError =
    yearBlurred && (parts.year !== "" || yearRequired) && !validYear.test(parts.year)
      ? copy.invalidYear
      : undefined;
  const message = error || yearError;

  function updateParts(next: DateParts) {
    const nextValue = getValue(next, precision);

    // Keep partial entries when the parent echoes null for an incomplete date.
    setDraft({ ...next, value: nextValue, precision });
    onValueChange(nextValue);
  }

  return (
    <fieldset {...bem({ modifiers: precision, extra: className })}>
      <legend {...bem({ element: "legend" })}>{label}</legend>
      <FieldRequirementScope required={Boolean(required)}>
        {precision !== "year" && (
          <AutocompleteField
            key={precision}
            ref={ref}
            label={precision === "month" ? copy.month : copy.quarter}
            variant={textFieldVariant}
            placeholder={precision === "month" ? copy.chooseMonth : copy.chooseQuarter}
            supportingText={precision === "month" ? copy.monthFormat : copy.quarterFormat}
            leadingIcon={leadingIcon}
            options={precision === "month" ? months : copy.quarters}
            value={parts.period}
            onValueChange={(period) => updateParts({ ...parts, period })}
            disabled={disabled}
            required={periodRequired}
            connectedEdges={["inline-end"]}
          />
        )}
        <TextField
          {...bem({ element: "year" })}
          label={copy.year}
          variant={textFieldVariant}
          leadingIcon={precision === "year" ? leadingIcon : undefined}
          supportingText={message ? undefined : copy.yearFormat}
          value={parts.year}
          ref={precision === "year" ? ref : undefined}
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
          connectedEdges={precision === "year" ? [] : ["inline-start"]}
        />
      </FieldRequirementScope>
      <p {...bem({ element: "message" })} id={messageId} aria-live="polite">
        {message}
      </p>
    </fieldset>
  );
}
