import { useId } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useFieldRequirement } from "#/shared/components/field-requirements/use-field-requirement";

const fieldBem = BEMHelper("text-field");

/** A side of the field joined to a neighbouring field. */
export type TextFieldEdge = "inline-start" | "inline-end" | "block-start" | "block-end";

export type TextFieldType = "text" | "email" | "number" | "password" | "search" | "tel" | "url";

interface TextFieldAppearance {
  label: string;
  variant?: "outlined" | "filled";
  supportingText?: string;
  error?: string;
  leadingIcon?: ReactNode;
  interactiveLeadingIcon?: boolean;
  trailingIcon?: ReactNode;
  /** Edges joined to neighbouring fields in a connected group, which get small corners. */
  connectedEdges?: ReadonlyArray<TextFieldEdge>;
}

export interface SingleLineTextFieldProps
  extends
    TextFieldAppearance,
    Omit<ComponentPropsWithRef<"input">, "children" | "size" | "type" | "prefix"> {
  multiline?: false;
  type?: TextFieldType;
  /** Text shown before the input once the label floats, such as a currency symbol. */
  prefix?: string;
  /**
   * Whether assistive technology reads the prefix with the input. Turn it off
   * when the prefix only restates the value's format, such as the `#` of a hex
   * colour. Defaults to `true`.
   */
  readPrefix?: boolean;
  /** Text shown after the input once the label floats, such as a unit. */
  suffix?: string;
}

export interface MultilineTextFieldProps
  extends
    TextFieldAppearance,
    Omit<ComponentPropsWithRef<"textarea">, "children" | "rows" | "cols" | "prefix"> {
  multiline: true;
  type?: never;
  prefix?: never;
  readPrefix?: never;
  suffix?: never;
}

export type TextFieldProps = SingleLineTextFieldProps | MultilineTextFieldProps;

export function TextField({
  "aria-describedby": describedBy,
  "aria-disabled": ariaDisabled,
  "aria-invalid": ariaInvalid,
  className,
  connectedEdges = [],
  dir,
  disabled,
  error,
  id: idProp,
  label,
  leadingIcon,
  interactiveLeadingIcon,
  placeholder,
  prefix,
  readOnly,
  readPrefix = true,
  required,
  style,
  suffix,
  supportingText,
  trailingIcon,
  variant = "filled",
  ...fieldProps
}: TextFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const supportingId = `${id}-supporting`;
  const prefixId = `${id}-prefix`;
  const suffixId = `${id}-suffix`;
  const blocked = disabled || ariaDisabled === true || ariaDisabled === "true";
  const visiblyRequired =
    Boolean(required) ||
    fieldProps["aria-required"] === true ||
    fieldProps["aria-required"] === "true";
  const requirement = useFieldRequirement({ required: visiblyRequired, supportingText });
  const message = error || requirement.supportingText;
  const description = [
    describedBy,
    prefix && readPrefix ? prefixId : undefined,
    suffix ? suffixId : undefined,
    message ? supportingId : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  const controlProps = {
    ...fieldBem({ element: "input" }),
    "aria-describedby": description || undefined,
    "aria-disabled": ariaDisabled,
    "aria-invalid": error ? true : ariaInvalid,
    disabled,
    id,
    placeholder: placeholder || " ",
    readOnly: readOnly || ariaDisabled === true || ariaDisabled === "true",
    required,
  };
  let control: ReactNode;
  if (fieldProps.multiline) {
    const { multiline: _multiline, type: _type, ...textareaProps } = fieldProps;
    control = <textarea {...textareaProps} {...controlProps} rows={3} />;
  } else {
    const { multiline: _multiline, type = "text", ...inputProps } = fieldProps;
    control = <input {...inputProps} {...controlProps} type={type} />;
  }

  return (
    <div
      {...fieldBem({
        modifiers: [
          variant,
          ...(fieldProps.multiline ? ["multiline"] : []),
          ...(leadingIcon ? ["with-leading-icon"] : []),
          ...(trailingIcon ? ["with-trailing-icon"] : []),
          ...(placeholder ? ["with-placeholder"] : []),
          ...connectedEdges.map((edge) => `connected-${edge}`),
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
            {requirement.showAsterisk && <span aria-hidden="true"> *</span>}
          </span>
        </label>
        {leadingIcon && (
          <span
            {...fieldBem({ element: "leading" })}
            aria-hidden={interactiveLeadingIcon ? undefined : true}
            inert={interactiveLeadingIcon && blocked}
          >
            {leadingIcon}
          </span>
        )}
        {prefix && (
          <span
            {...fieldBem({ element: "prefix" })}
            id={prefixId}
            aria-hidden={readPrefix ? undefined : true}
          >
            {prefix}
          </span>
        )}
        {control}
        {suffix && (
          <span {...fieldBem({ element: "suffix" })} id={suffixId}>
            {suffix}
          </span>
        )}
        {trailingIcon && (
          <div {...fieldBem({ element: "trailing" })} inert={blocked}>
            {trailingIcon}
          </div>
        )}
        <span {...fieldBem({ element: "outline" })} aria-hidden="true" />
      </div>
      <div {...fieldBem({ element: "supporting" })} aria-live="polite" aria-atomic="true">
        <span {...fieldBem({ element: "supporting-text" })} id={supportingId}>
          {message}
        </span>
      </div>
    </div>
  );
}
