import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field";
import { useNativeFormValue } from "#/shared/hooks/use-native-form-value";
import { focusFirstInvalid } from "#/shared/lib/forms";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";
import { defaultMaxDate, defaultMinDate, formatInputDate, parseIsoDate, toIsoDate } from "./lib";
import type { IsoDate } from "./lib";
import { ModalDatePicker } from "./modal";

const bem = BEMHelper("date-field");

export interface DateFieldProps {
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onValueChange?: (value: IsoDate | null) => void;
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
  const nativeRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const { value, setValue } = useNativeFormValue({
    ref: nativeRef,
    value: valueProp,
    defaultValue,
    onValueChange,
    onReset: (restored) => {
      setOpen(false);
      setValidationError("");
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
  useEffect(() => {
    nativeRef.current?.setCustomValidity(
      value && isDateDisabled?.(value) ? copy.validation.dateNotAllowed : "",
    );
  }, [value, isDateDisabled]);

  return (
    <div {...bem({ extra: className })}>
      <TextField
        ref={mergedRef}
        form={form}
        label={label}
        variant={textFieldVariant}
        leadingIcon={leadingIcon}
        value={formattedValue}
        readOnly
        disabled={disabled}
        supportingText={copy.input.format}
        error={error || validationError}
        aria-required={required}
        trailingIcon={
          <IconButton
            color="standard"
            size="small"
            icon={<MdSymbol size={24}>calendar_month</MdSymbol>}
            tooltip={copy.dateField}
            disabled={disabled}
            onClick={() => setOpen(true)}
          />
        }
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      <input
        ref={nativeRef}
        type="date"
        name={name}
        form={form}
        value={value ?? ""}
        min={min ?? defaultMinDate}
        max={max ?? defaultMaxDate}
        required={required}
        disabled={disabled}
        hidden
        inert
        onChange={(event) => setValue(event.currentTarget.value || null)}
        onInvalid={(event) => {
          event.preventDefault();
          setValidationError(event.currentTarget.validationMessage);
          focusFirstInvalid(event.currentTarget, inputRef.current);
        }}
      />
      <ModalDatePicker
        open={open}
        value={value}
        onOpenChange={setOpen}
        onValueChange={(next) => {
          setValidationError("");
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
