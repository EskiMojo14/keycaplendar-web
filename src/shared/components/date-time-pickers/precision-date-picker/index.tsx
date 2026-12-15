import { parseDate } from "@internationalized/date";
import { useRef } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { ResponsiveDatePicker } from "#/shared/components/date-time-pickers/date-picker";
import type { IsoDate } from "#/shared/components/date-time-pickers/date-picker";
import { ImpreciseDatePicker } from "#/shared/components/date-time-pickers/imprecise-date-picker";
import type {
  DatePrecision as ImpreciseDatePrecision,
  ImpreciseDatePickerProps,
} from "#/shared/components/date-time-pickers/imprecise-date-picker";
import { useNativeFormValue } from "#/shared/hooks/use-native-form-value";

import * as copy from "./copy";

const bem = BEMHelper("precision-date-picker");

export type DatePrecision = "day" | ImpreciseDatePrecision;

export interface PrecisionDatePickerProps extends Omit<ImpreciseDatePickerProps, "precision"> {
  precision?: DatePrecision;
  defaultPrecision?: DatePrecision;
  onPrecisionChange?: (precision: DatePrecision) => void;
  precisionName?: string;
}

function normaliseDate(value: IsoDate | null, precision: DatePrecision): IsoDate | null {
  if (value === null) return null;
  const date = parseDate(value);
  if (precision === "day") return date.toString();
  let month = date.month;
  if (precision === "quarter") month = Math.floor((date.month - 1) / 3) * 3 + 1;
  else if (precision === "year") month = 1;
  const start = date.set({ month, day: 1 });
  return start.toString();
}

export function PrecisionDatePicker({
  value,
  defaultValue = null,
  onValueChange,
  precision: precisionProp,
  defaultPrecision = "day",
  onPrecisionChange,
  label = copy.date,
  leadingIcon,
  textFieldVariant,
  name,
  precisionName = name ? `${name}_precision` : undefined,
  form,
  disabled,
  required,
  error,
  className,
}: PrecisionDatePickerProps) {
  // Keep the form association mounted when a different picker replaces the visible fields.
  const precisionRef = useRef<HTMLInputElement>(null);
  const { value: precision, setValue: setPrecision } = useNativeFormValue({
    ref: precisionRef,
    value: precisionProp,
    defaultValue: defaultPrecision,
    onValueChange: onPrecisionChange,
  });
  const { value: selectedValue, setValue } = useNativeFormValue({
    ref: precisionRef,
    value,
    defaultValue,
    onValueChange,
  });
  const date = normaliseDate(selectedValue, precision);
  const pickerProps = {
    value: date,
    onValueChange: setValue,
    label,
    leadingIcon,
    textFieldVariant,
    name,
    form,
    disabled,
    required,
    error,
  };

  function changePrecision(next: DatePrecision) {
    const nextDate = normaliseDate(date, next);
    setPrecision(next);
    if (nextDate !== selectedValue) setValue(nextDate);
  }

  return (
    <fieldset {...bem({ extra: className })} disabled={disabled}>
      <legend {...bem({ element: "label" })}>
        {label}
        {required && <span aria-hidden="true">{copy.requiredIndicator}</span>}
      </legend>
      <ButtonGroup
        {...bem({ element: "precision" })}
        aria-label={copy.precisionLabel(label)}
        variant="connected"
        size="extra-small"
      >
        {copy.precisions.map((option) => (
          <Button
            key={option.value}
            aria-label={option.label}
            selected={option.value === precision}
            disabled={disabled}
            onClick={(event) => {
              if (option.value === precision) {
                event.preventDefault();
                return;
              }
              changePrecision(option.value);
            }}
          >
            <span {...bem({ element: "precision-label" })} aria-hidden="true">
              {option.label}
            </span>
            <span {...bem({ element: "precision-initial" })} aria-hidden="true">
              {option.shortLabel}
            </span>
          </Button>
        ))}
      </ButtonGroup>
      {precision === "day" ? (
        <ResponsiveDatePicker {...pickerProps} {...bem({ element: "day" })} label={copy.day} />
      ) : (
        <ImpreciseDatePicker {...pickerProps} precision={precision} />
      )}
      <input
        ref={precisionRef}
        type="hidden"
        name={precisionName}
        form={form}
        value={precision}
        disabled={disabled}
      />
    </fieldset>
  );
}
