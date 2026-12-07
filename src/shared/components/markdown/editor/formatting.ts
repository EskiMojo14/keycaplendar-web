import { code } from "#/utils";

import * as copy from "./copy";

const leadingStars = /^\*+/;
const trailingStars = /\*+$/;
const leadingWhitespace = /^\s*/;
const trailingWhitespace = /\s*$/;
const bulletPrefix = /^- /;
const headingPrefix = /^#{1,6} /;
const headingCommand = /^heading([1-6])$/;
const quotePrefix = /^> /;
const numberedPrefix = /^\d+\. /;
const taskPrefix = /^- \[[ xX]\] /;
const backtickRuns = /`+/g;

export const headingLevels = [1, 2, 3, 4, 5, 6] as const;
export type HeadingLevel = (typeof headingLevels)[number];

export type MarkdownCommand =
  | "bold"
  | "italic"
  | "strikethrough"
  | "inlineCode"
  | `heading${HeadingLevel}`
  | "quote"
  | "bulletList"
  | "numberedList"
  | "taskList"
  | "link"
  | "codeBlock";

export interface MarkdownEdit {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

interface MarkdownSelection {
  value: string;
  start: number;
  end: number;
}

function replaceSelection(
  selection: MarkdownSelection,
  replacement: string,
  selectedStart: number,
  selectedEnd: number,
): MarkdownEdit {
  return {
    value:
      selection.value.slice(0, selection.start) +
      replacement +
      selection.value.slice(selection.end),
    selectionStart: selection.start + selectedStart,
    selectionEnd: selection.start + selectedEnd,
  };
}

function wrap(selection: MarkdownSelection, marker: string): MarkdownEdit {
  const { value, start, end } = selection;
  const selected = value.slice(start, end);
  const leading = selected.match(leadingWhitespace)?.[0] ?? "";
  const trailing = selected.match(trailingWhitespace)?.[0] ?? "";
  const selectedText = selected.slice(leading.length, selected.length - trailing.length);
  if (selected.length > 0 && !selectedText) {
    return { value, selectionStart: start, selectionEnd: end };
  }
  const text = selectedText || copy.placeholder.text;

  const contentStart = start + leading.length;
  const contentEnd = end - trailing.length;
  const selectedStars = text.match(leadingStars)?.[0].length ?? 0;
  const precedingStars = value.slice(0, contentStart).match(trailingStars)?.[0].length ?? 0;

  if (
    text.length >= marker.length * 2 &&
    text.startsWith(marker) &&
    text.endsWith(marker) &&
    (marker !== "*" || selectedStars % 2 === 1)
  ) {
    const unwrapped = text.slice(marker.length, -marker.length);
    const replacement = leading + unwrapped + trailing;
    return replaceSelection(
      selection,
      replacement,
      leading.length,
      leading.length + unwrapped.length,
    );
  }
  if (
    contentStart >= marker.length &&
    value.slice(contentStart - marker.length, contentStart) === marker &&
    value.slice(contentEnd, contentEnd + marker.length) === marker &&
    (marker !== "*" || precedingStars % 2 === 1)
  ) {
    const expandedSelection = {
      value,
      start: contentStart - marker.length,
      end: contentEnd + marker.length,
    };
    return replaceSelection(expandedSelection, text, 0, text.length);
  }

  const replacement = leading + marker + text + marker + trailing;
  const selectedStart = leading.length + marker.length;
  return replaceSelection(selection, replacement, selectedStart, selectedStart + text.length);
}

function prefixLines(selection: MarkdownSelection, command: MarkdownCommand): MarkdownEdit {
  const { value, start, end } = selection;
  const lineStart = value.slice(0, start).lastIndexOf("\n") + 1;
  const lastSelectedPosition = end > start && value[end - 1] === "\n" ? end - 1 : end;
  const nextNewline = value.indexOf("\n", lastSelectedPosition);
  const lineEnd = nextNewline < 0 ? value.length : nextNewline;
  const lines = value.slice(lineStart, lineEnd).split("\n");
  let marker = "- ";
  let pattern = bulletPrefix;
  const headingLevel = Number(headingCommand.exec(command)?.[1] ?? 0);
  if (headingLevel) {
    marker = "#".repeat(headingLevel) + " ";
    const headingPattern = code.withOptions({ trimWhitespace: false }).regex`^${marker}`;
    pattern = new RegExp(headingPattern);
  } else if (command === "quote") {
    marker = "> ";
    pattern = quotePrefix;
  } else if (command === "numberedList") {
    pattern = numberedPrefix;
  } else if (command === "taskList") {
    marker = "- [ ] ";
    pattern = taskPrefix;
  }

  const remove = lines.every((line) => pattern.test(line));
  const formatted = lines.map((line, index) => {
    if (remove) return line.replace(pattern, "");
    if (!headingLevel && command !== "numberedList" && pattern.test(line)) return line;

    const prefix = command === "numberedList" ? `${index + 1}. ` : marker;
    let text = line;
    if (headingLevel) {
      // Switching heading levels replaces the existing level rather than nesting markers.
      text = line.replace(headingPrefix, "");
    } else if (command === "numberedList") {
      text = line.replace(numberedPrefix, "");
    }
    return prefix + (text || copy.placeholder.text);
  });
  const replacement = formatted.join("\n");
  const expandedSelection = { value, start: lineStart, end: lineEnd };
  if (!remove && lines.length === 1 && lines[0] === "") {
    const placeholderStart = replacement.length - copy.placeholder.text.length;
    return replaceSelection(expandedSelection, replacement, placeholderStart, replacement.length);
  }
  return replaceSelection(expandedSelection, replacement, 0, replacement.length);
}

export function formatMarkdown(
  command: MarkdownCommand,
  selection: MarkdownSelection,
): MarkdownEdit {
  if (command === "bold") return wrap(selection, "**");
  if (command === "italic") return wrap(selection, "*");
  if (command === "strikethrough") return wrap(selection, "~~");
  if (command === "inlineCode") {
    const selected = selection.value.slice(selection.start, selection.end);
    const runs = selected.match(backtickRuns) ?? [];
    const length = Math.max(0, ...runs.map((run) => run.length)) + 1;
    const marker = "`".repeat(length);
    const hasBoundaryBackticks = selected.startsWith("`") || selected.endsWith("`");
    const preservesBoundarySpaces =
      selected.startsWith(" ") && selected.endsWith(" ") && selected.trim() !== "";
    const paddedMarker = hasBoundaryBackticks || preservesBoundarySpaces ? marker + " " : marker;
    const closingMarker = paddedMarker.endsWith(" ") ? " " + marker : marker;
    const text = selected || copy.placeholder.code;
    return replaceSelection(
      selection,
      paddedMarker + text + closingMarker,
      paddedMarker.length,
      paddedMarker.length + text.length,
    );
  }
  if (command === "link") {
    const selected = selection.value.slice(selection.start, selection.end);
    const text = selected || copy.placeholder.link;
    const prefix = "[";
    const replacement = `${prefix}${text}](${copy.placeholder.url})`;
    const urlStart = prefix.length + text.length + 2;
    return replaceSelection(
      selection,
      replacement,
      urlStart,
      urlStart + copy.placeholder.url.length,
    );
  }
  if (command === "codeBlock") {
    const { value, start, end } = selection;
    const selected = value.slice(start, end) || copy.placeholder.code;
    const runs = selected.match(backtickRuns) ?? [];
    const fenceLength = Math.max(2, ...runs.map((run) => run.length)) + 1;
    const fence = "`".repeat(fenceLength);
    const before = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
    const after = end < value.length && value[end] !== "\n" ? "\n" : "";
    const prefix = `${before}${fence}\n`;
    const replacement = `${prefix}${selected}\n${fence}${after}`;
    return replaceSelection(selection, replacement, prefix.length, prefix.length + selected.length);
  }
  return prefixLines(selection, command);
}
