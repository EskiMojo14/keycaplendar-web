import type { PayloadAction } from "@reduxjs/toolkit";
import { radEventListeners } from "rad-event-listeners";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef } from "react";
import type { ReactNode, Ref } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";
import { useLocalSlice } from "use-local-slice";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { FieldRequirementScope, RequiredIndicator } from "#/shared/components/field-requirements";
import { FileInput } from "#/shared/components/file-input";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useNativeFormReset } from "#/shared/hooks/use-native-form-reset";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";

const inputBem = BEMHelper("file-or-url-input");

export type FileOrUrlValue = File | string | null;

type InputSource = "file" | "url";

interface SourceSelectionState {
  valueSource: InputSource;
  selectedSource: InputSource;
}

const selectionReducers = {
  sourceSelected(state: SourceSelectionState, action: PayloadAction<InputSource>) {
    state.selectedSource = action.payload;
  },
  valueSourceChanged(state: SourceSelectionState, action: PayloadAction<InputSource>) {
    state.valueSource = action.payload;
    state.selectedSource = action.payload;
  },
};

function initialSelectionState(source: InputSource): SourceSelectionState {
  return { valueSource: source, selectedSource: source };
}

export interface FileOrUrlInputProps {
  ref?: Ref<HTMLInputElement>;
  label: string;
  children?: ReactNode;
  value: FileOrUrlValue;
  onValueChange: (value: FileOrUrlValue) => void;
  accept?: string;
  required?: boolean;
  disabled?: boolean;
  supportingText?: string;
  error?: string;
  placeholder?: string;
  variant?: "outlined" | "filled";
}

function setFile(input: HTMLInputElement, file: File | null) {
  if (input.files?.length === 1 && input.files[0] === file) return;
  if (!file) {
    input.value = "";
    return;
  }
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
}

export function FileOrUrlInput({
  ref,
  label,
  children,
  value,
  onValueChange,
  accept,
  required,
  disabled,
  supportingText,
  error,
  placeholder,
  variant,
}: FileOrUrlInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const labelId = `${id}-label`;
  const isUrl = typeof value === "string";
  const file = isUrl ? null : value;
  const source: InputSource = isUrl ? "url" : "file";
  const [selection, selectionActions] = useLocalSlice({
    initialArg: source,
    init: initialSelectionState,
    reducers: selectionReducers,
  });
  let selectedSource = selection.selectedSource;
  if (source !== selection.valueSource) {
    selectedSource = source;
    selectionActions.valueSourceChanged(source);
  }
  const submittedSource = value === null ? selectedSource : source;

  const revealInvalidSource = useEffectEvent((event: Event) => {
    if (event.target !== fileRef.current?.form || selectedSource === submittedSource) return;
    const input = submittedSource === "file" ? fileRef.current : urlRef.current;
    if (input && (error || !input.validity.valid)) {
      flushSync(() => selectionActions.sourceSelected(submittedSource));
    }
  });
  useEffect(() => {
    const root = fileRef.current?.getRootNode();
    if (!root) return undefined;
    // Reveal retained values with errors before a custom form library tries to focus them.
    return radEventListeners(root, { submit: [revealInvalidSource, true] });
  }, []);

  useLayoutEffect(() => {
    if (fileRef.current) setFile(fileRef.current, file);
  }, [file]);

  // Native reset clears the file input; restore the controlled file.
  useNativeFormReset(fileRef, () => {
    if (fileRef.current) setFile(fileRef.current, file);
  });

  return (
    <div {...inputBem({ modifiers: error ? ["error"] : [] })}>
      <label {...inputBem({ element: "label" })} htmlFor={`${id}-${selectedSource}`} id={labelId}>
        {label}
        <RequiredIndicator required={Boolean(required)} />
      </label>
      {children && <div {...inputBem({ element: "preview" })}>{children}</div>}
      <div {...inputBem({ element: "source-group" })}>
        <ButtonGroup variant="connected" size="extra-small" aria-label={copy.sourceLabel(label)}>
          <Button
            selected={selectedSource === "file"}
            disabled={disabled}
            onClick={() => selectionActions.sourceSelected("file")}
            icon={<MdSymbol canFill={false}>attach_file</MdSymbol>}
          >
            {copy.file}
          </Button>
          <Button
            selected={selectedSource === "url"}
            disabled={disabled}
            onClick={() => selectionActions.sourceSelected("url")}
            icon={<MdSymbol canFill={false}>link</MdSymbol>}
          >
            {copy.url}
          </Button>
        </ButtonGroup>
      </div>
      <FieldRequirementScope required={Boolean(required)}>
        <div hidden={selectedSource !== "file"} {...inputBem({ element: "panel" })}>
          <FileInput
            ref={mergeRefs(fileRef, submittedSource === "file" ? ref : undefined)}
            id={`${id}-file`}
            aria-labelledby={labelId}
            label={label}
            accept={accept}
            required={required && submittedSource === "file"}
            disabled={disabled || (selectedSource !== "file" && submittedSource !== "file")}
            supportingText={supportingText}
            error={error}
            onChange={(event) => {
              const selectedFile = event.currentTarget.files?.[0] ?? null;
              onValueChange(selectedFile);
              setFile(event.currentTarget, file);
            }}
          />
        </div>
        <div hidden={selectedSource !== "url"} {...inputBem({ element: "panel" })}>
          <TextField
            ref={mergeRefs(urlRef, submittedSource === "url" ? ref : undefined)}
            id={`${id}-url`}
            aria-labelledby={labelId}
            label={label}
            type="url"
            required={required && submittedSource === "url"}
            disabled={disabled || (selectedSource !== "url" && submittedSource !== "url")}
            supportingText={supportingText}
            error={error}
            placeholder={placeholder}
            variant={variant}
            value={isUrl ? value : ""}
            onChange={(event) => onValueChange(event.currentTarget.value)}
            onInvalid={(event) => {
              if (selectedSource === "url") return;
              // Native validation cancels submit before the submit listener runs, so reveal here.
              event.preventDefault();
              const input = event.currentTarget;
              flushSync(() => selectionActions.sourceSelected("url"));
              input.focus();
              input.reportValidity();
            }}
          />
        </div>
      </FieldRequirementScope>
    </div>
  );
}
