import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field/text-field";

import { hexFieldText, hexFromFieldText, isHexColor, normalizeHex } from "./hct";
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
  value: string;
  onValueChange: (value: string) => void;
}

export function ColorField({
  value,
  onValueChange,
  disabled,
  readOnly,
  onBlur,
  ...props
}: ColorFieldProps) {
  const hasColour = isHexColor(value);
  const hex = hasColour ? normalizeHex(value) : "#000000";
  return (
    <TextField
      {...props}
      prefix="#"
      readPrefix={false}
      value={hexFieldText(value)}
      onChange={(event) => onValueChange(hexFromFieldText(event.currentTarget.value))}
      disabled={disabled}
      readOnly={readOnly}
      interactiveLeadingIcon
      onBlur={(event) => {
        if (isHexColor(value)) {
          const normalizedValue = normalizeHex(value);
          if (normalizedValue !== value) onValueChange(normalizedValue);
        }
        onBlur?.(event);
      }}
      leadingIcon={
        <ColorSwatch
          value={hex}
          hasColour={hasColour}
          disabled={disabled || readOnly}
          onChange={(event) => onValueChange(event.currentTarget.value)}
        />
      }
    />
  );
}
