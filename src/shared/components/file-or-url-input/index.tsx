import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { FileInput } from "#/shared/components/file-input";
import { Tab, TabList, TabPanel, Tabs } from "#/shared/components/tabs";
import { TextField } from "#/shared/components/text-field";
import { useNativeFormReset } from "#/shared/hooks/use-native-form-value";

import * as copy from "./copy";

const inputBem = BEMHelper("file-or-url-input");

export type FileOrUrlValue = File | string | null;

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

  useLayoutEffect(() => {
    if (fileRef.current) setFile(fileRef.current, file);
  }, [file]);

  useNativeFormReset(fileRef, () => {
    if (fileRef.current) setFile(fileRef.current, file);
    if (urlRef.current) urlRef.current.value = isUrl ? value : "";
  });

  return (
    <div {...inputBem({ modifiers: error ? ["error"] : [] })}>
      <label
        {...inputBem({ element: "label" })}
        htmlFor={`${id}-${isUrl ? "url" : "file"}`}
        id={labelId}
      >
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children && <div {...inputBem({ element: "preview" })}>{children}</div>}
      <Tabs
        variant="secondary"
        value={isUrl ? "url" : "file"}
        onValueChange={(tab) => onValueChange(tab === "url" ? "" : null)}
      >
        <TabList {...inputBem({ element: "tab-list" })} aria-label={copy.tabListLabel(label)}>
          <Tab value="file" disabled={disabled}>
            {copy.file}
          </Tab>
          <Tab value="url" disabled={disabled}>
            {copy.url}
          </Tab>
        </TabList>
        <TabPanel value="file" tabIndex={-1} {...inputBem({ element: "panel" })}>
          <FileInput
            ref={fileRef}
            id={`${id}-file`}
            aria-labelledby={labelId}
            label={label}
            name={name}
            form={form}
            accept={accept}
            required={required}
            disabled={disabled || isUrl}
            supportingText={supportingText}
            error={error}
            onChange={(event) => {
              const selectedFile = event.currentTarget.files?.[0] ?? null;
              onValueChange(selectedFile);
              setFile(event.currentTarget, file);
            }}
          />
        </TabPanel>
        <TabPanel value="url" tabIndex={-1} {...inputBem({ element: "panel" })}>
          <TextField
            ref={urlRef}
            id={`${id}-url`}
            aria-labelledby={labelId}
            label={label}
            type="url"
            name={name}
            form={form}
            required={required}
            disabled={disabled || !isUrl}
            supportingText={supportingText}
            error={error}
            placeholder={placeholder}
            variant={variant}
            value={isUrl ? value : ""}
            onChange={(event) => onValueChange(event.currentTarget.value)}
          />
        </TabPanel>
      </Tabs>
    </div>
  );
}
