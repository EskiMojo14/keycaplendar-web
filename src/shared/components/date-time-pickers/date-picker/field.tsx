import { useEffect, useMemo, useRef, useState } from "react";
import type { FocusEventHandler, ReactNode, Ref } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field";
import { useNativeFormValue } from "#/shared/hooks/use-native-form-value";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";
import {
  dateInputFormat,
  formatInputDate,
  getDateBounds,
  isDateUnavailable,
  isOutOfBounds,
  parseInputDate,
  parseIsoDate,
  toIsoDate,
} from "./lib";
import type { DateConstraints, DateInputResult, IsoDate } from "./lib";
import { ModalDatePicker } from "./modal";

const bem = BEMHelper("date-field");

function getInputError(result: DateInputResult, required: boolean | undefined) {
  if (result.status === "invalid") return result.message;
  if (result.status === "empty" && required) return copy.validation.required;
  return "";
}

function getInputResult(text: string, selected: Date | null, constraints: DateConstraints) {
  // Calendar selections can predate the range supported by the typed-date parser.
  if (
    selected &&
    Number(toIsoDate(selected).slice(0, 4)) < 1000 &&
    text === formatInputDate(selected)
  ) {
    if (isOutOfBounds(selected, constraints.bounds)) {
      const { min, max } = constraints.bounds;
      return {
        status: "invalid",
        message: copy.validation.dateOutOfRange(formatInputDate(min), formatInputDate(max)),
      } satisfies DateInputResult;
    }
    if (isDateUnavailable(selected, constraints)) {
      return {
        status: "invalid",
        message: copy.validation.dateNotAllowed,
      } satisfies DateInputResult;
    }
    return { status: "valid", date: selected } satisfies DateInputResult;
  }
  return parseInputDate(text, constraints);
}

export interface DateFieldProps {
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onValueChange?: (value: IsoDate | null) => void;
  onFocus?: FocusEventHandler<HTMLInputElement>;
  /** Runs after blur commits the typed date. */
  onBlur?: FocusEventHandler<HTMLInputElement>;
  name?: string;
  form?: string;
  required?: boolean;
  error?: string;
  ref?: Ref<HTMLInputElement>;
  label?: string;
  leadingIcon?: ReactNode;
  textFieldVariant?: SingleLineTextFieldProps["variant"];
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (date: IsoDate) => boolean;
  disabled?: boolean;
  className?: string;
}

export function DateField({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  onFocus,
  onBlur,
  name,
  form,
  required,
  error,
  ref,
  label = copy.date,
  leadingIcon,
  textFieldVariant,
  min,
  max,
  isDateDisabled,
  disabled,
  className,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [editedInput, setEditedInput] = useState<{ value: IsoDate | null; text: string } | null>(
    null,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const { value, setValue } = useNativeFormValue({
    ref: inputRef,
    value: valueProp,
    defaultValue,
    onValueChange,
    onReset: (restored) => {
      setOpen(false);
      setValidationError("");
      setEditedInput(null);
      const restoredDate = parseIsoDate(restored);
      if (inputRef.current)
        inputRef.current.value = restoredDate ? formatInputDate(restoredDate) : "";
    },
  });
  const date = parseIsoDate(value);
  if (value !== null && (!date || toIsoDate(date) !== value)) {
    throw new Error("DateField requires a valid YYYY-MM-DD date.");
  }
  const formattedValue = date ? formatInputDate(date) : "";
  const inputValue = editedInput?.value === value ? editedInput.text : formattedValue;
  const bounds = useMemo(() => getDateBounds(min, max), [min, max]);
  const constraints = useMemo<DateConstraints>(
    () => ({ bounds, isDateDisabled }),
    [bounds, isDateDisabled],
  );
  const inputResult = getInputResult(inputValue, date, constraints);
  const inputError = getInputError(inputResult, required);
  const formValue = inputResult.status === "valid" ? toIsoDate(inputResult.date) : "";
  useEffect(() => {
    inputRef.current?.setCustomValidity(inputError);
  }, [inputError]);

  const commitInput = () => {
    if (inputResult.status === "invalid" || (inputResult.status === "empty" && required)) {
      setValidationError(inputError);
      return;
    }
    const nextValue = inputResult.status === "valid" ? toIsoDate(inputResult.date) : null;
    const text = inputResult.status === "valid" ? formatInputDate(inputResult.date) : "";
    setEditedInput({ value: nextValue, text });
    setValidationError("");
    if (nextValue !== value) setValue(nextValue);
  };

  return (
    <div {...bem({ extra: className })}>
      <TextField
        ref={mergedRef}
        form={form}
        required={required}
        label={label}
        variant={textFieldVariant}
        leadingIcon={leadingIcon}
        value={inputValue}
        disabled={disabled}
        autoComplete="off"
        inputMode="numeric"
        placeholder={dateInputFormat.placeholder}
        supportingText={copy.input.format}
        error={error || validationError}
        trailingIcon={
          <IconButton
            color="standard"
            size="small"
            icon={<MdSymbol size={24}>calendar_month</MdSymbol>}
            tooltip={copy.dateField}
            aria-haspopup="dialog"
            disabled={disabled}
            onClick={() => setOpen(true)}
          />
        }
        onChange={(event) => {
          const text = event.currentTarget.value;
          const result = getInputResult(text, date, constraints);
          event.currentTarget.setCustomValidity(getInputError(result, required));
          setEditedInput({ value, text });
          setValidationError("");
        }}
        onFocus={onFocus}
        onBlur={(event) => {
          commitInput();
          onBlur?.(event);
        }}
        onInvalid={(event) => setValidationError(event.currentTarget.validationMessage)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) commitInput();
        }}
      />
      {name && (
        <input type="hidden" name={name} form={form} value={formValue} disabled={disabled} />
      )}
      <ModalDatePicker
        open={open}
        value={value}
        onOpenChange={setOpen}
        onValueChange={(next) => {
          setValidationError("");
          setEditedInput(null);
          setValue(next);
        }}
        label={label}
        min={min}
        leadingIcon={leadingIcon}
        textFieldVariant={textFieldVariant}
        max={max}
        isDateDisabled={isDateDisabled}
      />
    </div>
  );
}
