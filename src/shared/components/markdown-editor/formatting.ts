import * as copy from "./copy";

const leadingStars = /^\*+/;
const trailingStars = /\*+$/;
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
  | "image"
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
  const selectedStars = selected.match(leadingStars)?.[0].length ?? 0;
  const precedingStars = value.slice(0, start).match(trailingStars)?.[0].length ?? 0;

  if (
    selected.length >= marker.length * 2 &&
    selected.startsWith(marker) &&
    selected.endsWith(marker) &&
    (marker !== "*" || selectedStars % 2 === 1)
  ) {
    const unwrapped = selected.slice(marker.length, -marker.length);
    return replaceSelection(selection, unwrapped, 0, unwrapped.length);
  }
  if (
    start >= marker.length &&
    value.slice(start - marker.length, start) === marker &&
    value.slice(end, end + marker.length) === marker &&
    (marker !== "*" || precedingStars % 2 === 1)
  ) {
    const expandedSelection = { value, start: start - marker.length, end: end + marker.length };
    return replaceSelection(expandedSelection, selected, 0, selected.length);
  }

  const text = selected || copy.textPlaceholder;
  return replaceSelection(
    selection,
    marker + text + marker,
    marker.length,
    marker.length + text.length,
  );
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
    pattern = new RegExp(`^${marker}`);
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
    const prefix = command === "numberedList" ? `${index + 1}. ` : marker;
    // Switching heading levels replaces the existing level rather than nesting markers.
    const text = headingLevel ? line.replace(headingPrefix, "") : line;
    return prefix + (text || copy.textPlaceholder);
  });
  const replacement = formatted.join("\n");
  const expandedSelection = { value, start: lineStart, end: lineEnd };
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
    const paddedMarker = selected.startsWith("`") || selected.endsWith("`") ? marker + " " : marker;
    const closingMarker = paddedMarker.endsWith(" ") ? " " + marker : marker;
    const text = selected || copy.codePlaceholder;
    return replaceSelection(
      selection,
      paddedMarker + text + closingMarker,
      paddedMarker.length,
      paddedMarker.length + text.length,
    );
  }
  if (command === "link" || command === "image") {
    const selected = selection.value.slice(selection.start, selection.end);
    const text = selected || (command === "image" ? copy.imagePlaceholder : copy.linkPlaceholder);
    const prefix = command === "image" ? "![" : "[";
    const replacement = `${prefix}${text}](${copy.urlPlaceholder})`;
    const urlStart = prefix.length + text.length + 2;
    return replaceSelection(
      selection,
      replacement,
      urlStart,
      urlStart + copy.urlPlaceholder.length,
    );
  }
  if (command === "codeBlock") {
    const { value, start, end } = selection;
    const selected = value.slice(start, end) || copy.codePlaceholder;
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
