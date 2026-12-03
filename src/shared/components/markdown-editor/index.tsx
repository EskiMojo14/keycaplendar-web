import { radEventListeners } from "rad-event-listeners";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { EmptyState } from "#/shared/components/empty-state";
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
const remarkPlugins = [remarkGfm];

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
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const { panelsRef, prepareResize } = useMarkdownEditorTabResize();
  const [formattingError, setFormattingError] = useState("");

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
      <Tabs
        {...editorBem({ element: "tabs" })}
        defaultValue="edit"
        onValueChange={prepareResize}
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
                onChange={(event) => {
                  setFormattingError("");
                  onValueChange(event.currentTarget.value);
                }}
              />
            </div>
          </TabPanel>
          <TabPanel {...editorBem({ element: "preview-panel" })} value="preview">
            <div {...editorBem({ element: "preview" })}>
              {value.trim() ? (
                <Markdown remarkPlugins={remarkPlugins} skipHtml>
                  {value}
                </Markdown>
              ) : (
                <EmptyState
                  icon={<MdSymbol>edit_note</MdSymbol>}
                  title={copy.emptyPreviewTitle}
                  supporting={copy.emptyPreviewSupporting}
                />
              )}
            </div>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  );
}
