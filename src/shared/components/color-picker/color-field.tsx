import { useRef } from "react";

import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field/text-field";
import { useNativeFormValue } from "#/shared/hooks/use-native-form-value";
import { mergeRefs } from "#/shared/lib/merge-refs";

import { isHexColor, normalizeHex } from "./hct";
import { ColorSwatch } from "./swatch";

export interface ColorFieldProps extends Omit<
  SingleLineTextFieldProps,
  | "type"
  | "multiline"
  | "value"
  | "defaultValue"
  | "onChange"
  | "leadingIcon"
  | "trailingIcon"
  | "interactiveLeadingIcon"
> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

export function ColorField({
  ref,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  disabled,
  readOnly,
  form,
  onBlur,
  ...props
}: ColorFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue } = useNativeFormValue({
    ref: inputRef,
    value: valueProp,
    defaultValue,
    onValueChange,
  });
  const hasColour = isHexColor(value);
  const hex = hasColour ? normalizeHex(value) : "#000000";
  return (
    <TextField
      {...props}
      ref={mergeRefs(ref, inputRef)}
      value={value}
      onChange={(event) => setValue(event.currentTarget.value)}
      form={form}
      disabled={disabled}
      readOnly={readOnly}
      interactiveLeadingIcon
      onBlur={(event) => {
        if (isHexColor(value)) {
          const normalizedValue = normalizeHex(value);
          if (normalizedValue !== value) setValue(normalizedValue);
        }
        onBlur?.(event);
      }}
      leadingIcon={
        <ColorSwatch
          value={hex}
          hasColour={hasColour}
          form={form}
          disabled={disabled || readOnly}
          onChange={(event) => setValue(event.currentTarget.value)}
        />
      }
    />
  );
}
