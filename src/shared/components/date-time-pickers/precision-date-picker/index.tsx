import { parseDate } from "@internationalized/date";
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
import { FieldRequirementScope, RequiredIndicator } from "#/shared/components/field-requirements";

import * as copy from "./copy";

const bem = BEMHelper("precision-date-picker");

export type DatePrecision = "day" | ImpreciseDatePrecision;

export interface PrecisionDatePickerProps extends Omit<ImpreciseDatePickerProps, "precision"> {
  precision: DatePrecision;
  onPrecisionChange: (precision: DatePrecision) => void;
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
  onValueChange,
  precision,
  onPrecisionChange,
  ref,
  label = copy.date,
  leadingIcon,
  textFieldVariant,
  disabled,
  required,
  error,
  className,
}: PrecisionDatePickerProps) {
  const date = normaliseDate(value, precision);
  const pickerProps = {
    value: date,
    onValueChange,
    ref,
    label,
    leadingIcon,
    textFieldVariant,
    disabled,
    required,
    error,
  };

  function changePrecision(next: DatePrecision) {
    const nextDate = normaliseDate(date, next);
    onPrecisionChange(next);
    if (nextDate !== value) onValueChange(nextDate);
  }

  return (
    <fieldset {...bem({ extra: className })} disabled={disabled}>
      <legend {...bem({ element: "label" })}>
        {label}
        <RequiredIndicator required={Boolean(required)} />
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
      <FieldRequirementScope required={Boolean(required)}>
        {precision === "day" ? (
          <ResponsiveDatePicker {...pickerProps} {...bem({ element: "day" })} label={copy.day} />
        ) : (
          <ImpreciseDatePicker {...pickerProps} precision={precision} />
        )}
      </FieldRequirementScope>
    </fieldset>
  );
}
