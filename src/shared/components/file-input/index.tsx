import { useId, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, DragEvent } from "react";
import BEMHelper from "react-bem-helper";

import { useFieldRequirement } from "#/shared/components/field-requirements/use-field-requirement";
import { MdSymbol } from "#/shared/components/symbol";
import { useNativeFormReset } from "#/shared/hooks/use-native-form-reset";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";

const fileInputBem = BEMHelper("file-input");

export interface FileInputProps extends Omit<
  ComponentPropsWithRef<"input">,
  "children" | "type" | "value" | "defaultValue" | "size"
> {
  label: string;
  size?: "small" | "medium" | "large";
  supportingText?: string;
  error?: string;
}

export function FileInput({
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  "aria-labelledby": labelledBy,
  className,
  dir,
  disabled,
  error,
  id: idProp,
  label,
  multiple,
  onChange,
  ref,
  required,
  size = "medium",
  style,
  supportingText,
  ...props
}: FileInputProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const labelId = `${id}-label`;
  const instructionsId = `${id}-instructions`;
  const messageId = `${id}-message`;
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const [dragging, setDragging] = useState(false);
  const [dropError, setDropError] = useState("");
  const requirement = useFieldRequirement({ required: Boolean(required), supportingText });
  const message = error || dropError || requirement.supportingText;
  const description = [describedBy, instructionsId, message ? messageId : undefined]
    .filter(Boolean)
    .join(" ");

  useNativeFormReset(inputRef, () => {
    setDropError("");
    setDragging(false);
  });

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (inputRef.current?.matches(":disabled")) {
      event.dataTransfer.dropEffect = "none";
      return;
    }
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setDragging(false);
    const input = inputRef.current;
    if (!input || input.matches(":disabled")) return;
    const files = event.dataTransfer.files;
    if (files.length === 0) return;
    if (!multiple && files.length > 1) {
      setDropError(copy.tooManyFiles);
      return;
    }
    input.files = files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  return (
    <div
      {...fileInputBem({
        modifiers: [`size-${size}`, ...(dragging ? ["dragging"] : [])],
        extra: className ?? "",
      })}
      dir={dir}
      style={style}
      onDragOver={handleDragOver}
      onDragLeave={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setDragging(false);
        }
      }}
      onDrop={handleDrop}
    >
      <label {...fileInputBem({ element: "zone" })} htmlFor={id}>
        <MdSymbol {...fileInputBem({ element: "icon" })}>upload_file</MdSymbol>
        <span {...fileInputBem({ element: "label" })} id={labelId}>
          {label}
          {requirement.showAsterisk && <span aria-hidden="true"> *</span>}
        </span>
        <span {...fileInputBem({ element: "instructions" })} id={instructionsId}>
          {multiple ? copy.instructions : copy.singleInstructions}
        </span>
        <input
          {...props}
          {...fileInputBem({ element: "input" })}
          aria-describedby={description}
          aria-invalid={error || dropError ? true : ariaInvalid}
          aria-labelledby={labelledBy ?? labelId}
          disabled={disabled}
          id={id}
          multiple={multiple}
          onChange={(event) => {
            setDropError("");
            onChange?.(event);
          }}
          ref={mergedRef}
          required={required}
          type="file"
        />
      </label>
      <div {...fileInputBem({ element: "message" })} aria-live="polite" aria-atomic="true">
        <span id={messageId}>{message}</span>
      </div>
    </div>
  );
}
