import { materialShape } from "@kyralabs/m3e-shapes";
import type { PayloadAction } from "@reduxjs/toolkit";
import { radEventListeners } from "rad-event-listeners";
import { useEffect, useId, useMemo, useRef } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";
import { useLocalSlice } from "use-local-slice";

import { EmptyState } from "#/shared/components/empty-state";
import { RequiredIndicator } from "#/shared/components/field-requirements";
import { MarkdownPreview } from "#/shared/components/markdown/preview";
import { MdSymbol } from "#/shared/components/symbol";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "#/shared/components/tabs";
import { TextField } from "#/shared/components/text-field";
import type { MultilineTextFieldProps } from "#/shared/components/text-field";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { durationInMilliseconds } from "#/shared/styles/motion/time";

import * as copy from "./copy";
import { formatMarkdown } from "./formatting";
import type { MarkdownCommand } from "./formatting";
import { MarkdownToolbar } from "./toolbar";

const editorBem = BEMHelper("markdown-editor");
const emptyPreviewBackdrop = materialShape("Puffy");

interface EditorState {
  phase: "editing" | "previewing";
  formattingRejected: boolean;
}

const initialEditorState: EditorState = { phase: "editing", formattingRejected: false };
const editorSlice = {
  initialState: initialEditorState,
  reducers: {
    edited(state: EditorState) {
      state.phase = "editing";
      state.formattingRejected = false;
    },
    tabSelected(state: EditorState, action: PayloadAction<string>) {
      state.phase = action.payload === "preview" ? "previewing" : "editing";
    },
    formattingRejected(state: EditorState) {
      state.formattingRejected = true;
    },
  },
};

function useMarkdownEditorTabResize() {
  const panelsRef = useRef<HTMLDivElement>(null);
  const pendingBlockSize = useRef<number | null>(null);
  const animationRef = useRef<Animation | null>(null);

  useEffect(() => {
    const panels = panelsRef.current;
    if (!panels) return undefined;

    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let pendingFrame: number | undefined;
    const cancelAnimation = () => {
      if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);
      pendingFrame = undefined;
      animationRef.current?.cancel();
      animationRef.current = null;
      pendingBlockSize.current = null;
    };
    const resize = () => {
      pendingFrame = undefined;
      const from = pendingBlockSize.current;
      if (from === null) return;
      pendingBlockSize.current = null;
      animationRef.current?.cancel();
      animationRef.current = null;

      const style = getComputedStyle(panels);
      const to = Number.parseFloat(style.blockSize);
      if (preference.matches || Math.abs(from - to) < 1) return;

      const duration = durationInMilliseconds(
        style,
        "--md-sys-motion-spring-default-spatial-duration",
      );
      const easing = style.getPropertyValue("--md-sys-motion-spring-default-spatial").trim();
      const animation = panels.animate([{ blockSize: `${from}px` }, { blockSize: `${to}px` }], {
        duration,
        easing,
      });
      animationRef.current = animation;
      const finish = () => {
        if (animationRef.current === animation) animationRef.current = null;
      };
      radEventListeners(animation, { finish, cancel: finish }, { once: true });
    };
    const observer = new MutationObserver(() => {
      if (pendingBlockSize.current === null || pendingFrame !== undefined) return;
      pendingFrame = requestAnimationFrame(resize);
    });
    observer.observe(panels, {
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden"],
    });
    const listeners = new AbortController();
    radEventListeners(window, { resize: cancelAnimation }, { signal: listeners.signal });
    radEventListeners(preference, { change: cancelAnimation }, { signal: listeners.signal });

    return () => {
      observer.disconnect();
      listeners.abort();
      cancelAnimation();
    };
  }, []);

  function prepareResize() {
    const panels = panelsRef.current;
    if (panels) pendingBlockSize.current = Number.parseFloat(getComputedStyle(panels).blockSize);
  }

  return { panelsRef, prepareResize };
}

export interface MarkdownEditorProps extends Pick<
  MultilineTextFieldProps,
  | "label"
  | "variant"
  | "id"
  | "ref"
  | "disabled"
  | "readOnly"
  | "placeholder"
  | "maxLength"
  | "minLength"
  | "required"
  | "onBlur"
  | "className"
  | "style"
  | "dir"
  | "aria-describedby"
  | "leadingIcon"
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
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const { panelsRef, prepareResize } = useMarkdownEditorTabResize();
  const [editor, editorActions] = useLocalSlice(editorSlice);
  const tab = editor.phase === "previewing" ? "preview" : "edit";
  const formattingError = editor.formattingRejected ? copy.formatting.limit : "";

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
      editorActions.formattingRejected();
      input.focus();
      return;
    }
    flushSync(() => {
      editorActions.edited();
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
      <label {...editorBem({ element: "label" })} htmlFor={id} id={`${id}-label`}>
        {label}
        <RequiredIndicator required={Boolean(props.required)} />
      </label>
      <Tabs
        {...editorBem({ element: "tabs" })}
        value={tab}
        onValueChange={(next) => {
          prepareResize();
          editorActions.tabSelected(next);
        }}
        variant="secondary"
      >
        <TabList {...editorBem({ element: "tab-list" })} aria-label={copy.tabListLabel(label)}>
          <Tab value="edit">{copy.edit}</Tab>
          <Tab value="preview">{copy.preview}</Tab>
        </TabList>
        <TabPanels {...editorBem({ element: "panels" })} ref={panelsRef}>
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
                supportingText={formattingError || supportingText}
                error={error}
                aria-describedby={describedBy}
                aria-labelledby={`${id}-label`}
                onChange={(event) => {
                  editorActions.edited();
                  onValueChange(event.currentTarget.value);
                }}
              />
            </div>
          </TabPanel>
          <TabPanel {...editorBem({ element: "preview-panel" })} value="preview">
            {value.trim() ? (
              <MarkdownPreview {...editorBem({ element: "preview" })} value={value} />
            ) : (
              <div {...editorBem({ element: "preview" })}>
                <EmptyState
                  backdrop={emptyPreviewBackdrop}
                  icon={<MdSymbol>edit_note</MdSymbol>}
                  title={copy.emptyPreview.title}
                  supporting={copy.emptyPreview.supporting}
                />
              </div>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  );
}
