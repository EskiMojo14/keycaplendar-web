import { useId } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

const fieldBem = BEMHelper("text-field");

export type TextFieldType = "text" | "email" | "number" | "password" | "search" | "tel" | "url";

export interface TextFieldProps extends Omit<
  ComponentPropsWithRef<"input">,
  "children" | "size" | "type"
> {
  label: string;
  type?: TextFieldType;
  supportingText?: string;
  error?: string;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function TextField({
  "aria-describedby": describedBy,
  "aria-disabled": ariaDisabled,
  "aria-invalid": ariaInvalid,
  className,
  dir,
  disabled,
  error,
  id: idProp,
  label,
  leadingIcon,
  placeholder,
  readOnly,
  required,
  style,
  supportingText,
  trailingIcon,
  type = "text",
  ...inputProps
}: TextFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const supportingId = `${id}-supporting`;
  const message = error || supportingText;
  const description = [describedBy, message ? supportingId : undefined].filter(Boolean).join(" ");
  const blocked = disabled || ariaDisabled === true || ariaDisabled === "true";
  const visiblyRequired =
    required || inputProps["aria-required"] === true || inputProps["aria-required"] === "true";
  const notchLabel = visiblyRequired ? `${label} *` : label;

  return (
    <div
      {...fieldBem({
        modifiers: [
          ...(leadingIcon ? ["with-leading-icon"] : []),
          ...(trailingIcon ? ["with-trailing-icon"] : []),
          ...(placeholder ? ["with-placeholder"] : []),
        ],
        extra: className ?? "",
      })}
      dir={dir}
      style={style}
    >
      <div {...fieldBem({ element: "container" })}>
        <label {...fieldBem({ element: "label" })} htmlFor={id}>
          <span {...fieldBem({ element: "label-text" })}>
            {label}
            {visiblyRequired && <span aria-hidden="true"> *</span>}
          </span>
        </label>
        {leadingIcon && (
          <span {...fieldBem({ element: "leading" })} aria-hidden="true">
            {leadingIcon}
          </span>
        )}
        <input
          {...inputProps}
          {...fieldBem({ element: "input" })}
          aria-describedby={description || undefined}
          aria-disabled={ariaDisabled}
          aria-invalid={error ? true : ariaInvalid}
          disabled={disabled}
          id={id}
          placeholder={placeholder || " "}
          readOnly={readOnly || ariaDisabled === true || ariaDisabled === "true"}
          required={required}
          type={type}
        />
        {trailingIcon && (
          <span {...fieldBem({ element: "trailing" })} inert={blocked}>
            {trailingIcon}
          </span>
        )}
        <fieldset {...fieldBem({ element: "outline" })} aria-hidden="true">
          <legend {...fieldBem({ element: "notch" })}>
            <span>{notchLabel}</span>
          </legend>
        </fieldset>
      </div>
      <div {...fieldBem({ element: "supporting" })} aria-live="polite" aria-atomic="true">
        <span {...fieldBem({ element: "supporting-text" })} id={supportingId}>
          {message}
        </span>
      </div>
    </div>
  );
}
