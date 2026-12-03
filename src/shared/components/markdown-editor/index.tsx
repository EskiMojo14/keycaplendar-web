import { useId, useMemo, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Tabs, TabList, Tab, TabPanels, TabPanel } from "#/shared/components/tabs";
import { TextField } from "#/shared/components/text-field";
import type { MultilineTextFieldProps } from "#/shared/components/text-field";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";
import { formatMarkdown } from "./formatting";
import type { MarkdownCommand } from "./formatting";
import { MarkdownToolbar } from "./toolbar";

const editorBem = BEMHelper("markdown-editor");
const remarkPlugins = [remarkGfm];

export interface MarkdownEditorProps extends Pick<
  MultilineTextFieldProps,
  | "label"
  | "name"
  | "id"
  | "ref"
  | "disabled"
  | "readOnly"
  | "placeholder"
  | "maxLength"
  | "onBlur"
  | "className"
  | "style"
  | "dir"
  | "aria-describedby"
> {
  value: string;
  onValueChange: (value: string) => void;
  supportingText?: string;
  error?: string;
}

export function MarkdownEditor({
  "aria-describedby": describedBy,
  className,
  dir,
  error,
  label,
  onValueChange,
  ref,
  id: suppliedId,
  style,
  supportingText = copy.hint,
  value,
  ...props
}: MarkdownEditorProps) {
  const messageId = useId();
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const [formattingError, setFormattingError] = useState("");
  const message = error || formattingError || supportingText;
  const description = [describedBy, message ? messageId : undefined].filter(Boolean).join(" ");

  function applyFormatting(command: MarkdownCommand) {
    const input = inputRef.current;
    if (!input || input.readOnly || input.matches(":disabled")) return;
    const selection = { value, start: input.selectionStart, end: input.selectionEnd };
    const edit = formatMarkdown(command, selection);
    if (
      props.maxLength !== undefined &&
      props.maxLength >= 0 &&
      edit.value.length > props.maxLength
    ) {
      setFormattingError(copy.formattingLimit);
      input.focus();
      return;
    }
    flushSync(() => {
      setFormattingError("");
      onValueChange(edit.value);
    });
    input.focus();
    if (input.value === edit.value) {
      input.setSelectionRange(edit.selectionStart, edit.selectionEnd);
    }
  }

  return (
    <div
      {...editorBem({
        modifiers: error ? ["error"] : [],
        extra: className,
      })}
      dir={dir}
      style={style}
    >
      <Tabs defaultValue="edit" variant="secondary">
        <TabList aria-label={copy.tabListLabel(label)}>
          <Tab value="edit">{copy.edit}</Tab>
          <Tab value="preview">{copy.preview}</Tab>
        </TabList>
        <TabPanels>
          <TabPanel value="edit" tabIndex={-1}>
            <div {...editorBem({ element: "body" })}>
              <MarkdownToolbar
                controlId={id}
                disabled={Boolean(props.disabled || props.readOnly)}
                onAction={applyFormatting}
              />
              <TextField
                {...props}
                id={id}
                ref={mergedRef}
                multiline
                label={label}
                value={value}
                onChange={(event) => {
                  setFormattingError("");
                  onValueChange(event.currentTarget.value);
                }}
                aria-describedby={description || undefined}
                aria-invalid={error ? true : undefined}
              />
            </div>
          </TabPanel>
          <TabPanel value="preview">
            <div {...editorBem({ element: "preview" })}>
              {value.trim() ? (
                <Markdown remarkPlugins={remarkPlugins} skipHtml>
                  {value}
                </Markdown>
              ) : (
                <p {...editorBem({ element: "empty" })}>{copy.emptyPreview}</p>
              )}
            </div>
          </TabPanel>
        </TabPanels>
      </Tabs>
      <div {...editorBem({ element: "message" })} aria-live="polite" aria-atomic="true">
        <span id={messageId}>{message}</span>
      </div>
    </div>
  );
}
