import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { FileInput } from "#/shared/components/file-input";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useLocalSlice } from "#/shared/hooks/use-local-slice";
import { useNativeFormReset } from "#/shared/hooks/use-native-form-value";

import * as copy from "./copy";

const inputBem = BEMHelper("file-or-url-input");

export type FileOrUrlValue = File | string | null;

type InputSource = "file" | "url";

interface SourceSelectionState {
  valueSource: InputSource;
  selectedSource: InputSource;
}

const selectionReducers = {
  sourceSelected(state: SourceSelectionState, action: useLocalSlice.PayloadAction<InputSource>) {
    state.selectedSource = action.payload;
  },
  valueSourceChanged(
    state: SourceSelectionState,
    action: useLocalSlice.PayloadAction<InputSource>,
  ) {
    state.valueSource = action.payload;
    state.selectedSource = action.payload;
  },
};

function initialSelectionState(source: InputSource): SourceSelectionState {
  return { valueSource: source, selectedSource: source };
}

export interface FileOrUrlInputProps {
  label: string;
  children?: ReactNode;
  name?: string;
  form?: string;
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
  label,
  children,
  name,
  form,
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

  useLayoutEffect(() => {
    if (fileRef.current) setFile(fileRef.current, file);
  }, [file]);

  useNativeFormReset(fileRef, () => {
    if (fileRef.current) setFile(fileRef.current, file);
    if (urlRef.current) urlRef.current.value = isUrl ? value : "";
  });

  return (
    <div {...inputBem({ modifiers: error ? ["error"] : [] })}>
      <label {...inputBem({ element: "label" })} htmlFor={`${id}-${selectedSource}`} id={labelId}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children && <div {...inputBem({ element: "preview" })}>{children}</div>}
      <div {...inputBem({ element: "source-group" })}>
        <ButtonGroup variant="connected" aria-label={copy.sourceLabel(label)}>
          <Button
            color="tonal"
            selected={selectedSource === "file"}
            disabled={disabled}
            onClick={() => selectionActions.sourceSelected("file")}
            icon={<MdSymbol canFill={false}>attach_file</MdSymbol>}
          >
            {copy.file}
          </Button>
          <Button
            color="tonal"
            selected={selectedSource === "url"}
            disabled={disabled}
            onClick={() => selectionActions.sourceSelected("url")}
            icon={<MdSymbol canFill={false}>link</MdSymbol>}
          >
            {copy.url}
          </Button>
        </ButtonGroup>
      </div>
      <div hidden={selectedSource !== "file"} {...inputBem({ element: "panel" })}>
        <FileInput
          ref={fileRef}
          id={`${id}-file`}
          aria-labelledby={labelId}
          label={label}
          name={submittedSource === "file" ? name : undefined}
          form={form}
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
          ref={urlRef}
          id={`${id}-url`}
          aria-labelledby={labelId}
          label={label}
          type="url"
          name={submittedSource === "url" ? name : undefined}
          form={form}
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
            // Reveal an invalid retained URL before the browser tries to focus it.
            event.preventDefault();
            const input = event.currentTarget;
            flushSync(() => selectionActions.sourceSelected("url"));
            input.focus();
            input.reportValidity();
          }}
        />
      </div>
    </div>
  );
}
