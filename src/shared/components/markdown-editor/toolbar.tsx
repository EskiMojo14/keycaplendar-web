import { useHydrated } from "@tanstack/react-router";
import { useState } from "react";
import type { KeyboardEvent } from "react";
import BEMHelper from "react-bem-helper";

import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";
import type { MarkdownCommand } from "./formatting";

const editorBem = BEMHelper("markdown-editor");
const groups = [
  {
    label: copy.textStyles,
    actions: [
      { command: "bold", label: copy.bold, icon: <MdSymbol>format_bold</MdSymbol> },
      { command: "italic", label: copy.italic, icon: <MdSymbol>format_italic</MdSymbol> },
      {
        command: "strikethrough",
        label: copy.strikethrough,
        icon: <MdSymbol>strikethrough_s</MdSymbol>,
      },
      { command: "inlineCode", label: copy.inlineCode, icon: <MdSymbol>code</MdSymbol> },
    ],
  },
  {
    label: copy.blocks,
    actions: [
      { command: "heading", label: copy.heading, icon: <MdSymbol>format_h2</MdSymbol> },
      { command: "quote", label: copy.quote, icon: <MdSymbol>format_quote</MdSymbol> },
      { command: "codeBlock", label: copy.codeBlock, icon: <MdSymbol>data_object</MdSymbol> },
    ],
  },
  {
    label: copy.lists,
    actions: [
      {
        command: "bulletList",
        label: copy.bulletList,
        icon: <MdSymbol>format_list_bulleted</MdSymbol>,
      },
      {
        command: "numberedList",
        label: copy.numberedList,
        icon: <MdSymbol>format_list_numbered</MdSymbol>,
      },
      { command: "taskList", label: copy.taskList, icon: <MdSymbol>checklist</MdSymbol> },
    ],
  },
  {
    label: copy.insert,
    actions: [
      { command: "link", label: copy.link, icon: <MdSymbol>link</MdSymbol> },
      { command: "image", label: copy.image, icon: <MdSymbol>image</MdSymbol> },
    ],
  },
] as const;

interface MarkdownToolbarProps {
  controlId: string;
  disabled: boolean;
  onAction: (command: MarkdownCommand) => void;
}

export function MarkdownToolbar({ controlId, disabled, onAction }: MarkdownToolbarProps) {
  const hydrated = useHydrated();
  const nativeFocusGroup = hydrated && "focusGroup" in HTMLElement.prototype;
  const [activeCommand, setActiveCommand] = useState<MarkdownCommand>("bold");

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    // The toolbar, rather than each ButtonGroup, owns cross-group navigation.
    event.stopPropagation();
    if (nativeFocusGroup) return;
    if (!(event.target instanceof HTMLButtonElement)) return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const index = controls.indexOf(event.target);
    if (index < 0) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    let next = 0;
    if (event.key === "End") next = controls.length - 1;
    else if (event.key !== "Home") {
      const step = (event.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1);
      next = (index + step + controls.length) % controls.length;
    }
    event.preventDefault();
    controls[next]?.focus();
  }

  return (
    <div
      {...editorBem({ element: "toolbar" })}
      {...{ focusgroup: "toolbar wrap" }}
      role="toolbar"
      aria-label={copy.formatting}
      aria-controls={controlId}
      onKeyDownCapture={navigate}
    >
      {groups.map((group, index) => (
        <div key={group.label} {...editorBem({ element: "toolbar-group" })}>
          {index > 0 && <hr {...editorBem({ element: "separator" })} aria-orientation="vertical" />}
          <ButtonGroup size="extra-small" aria-label={group.label}>
            {group.actions.map(({ command, label, icon }) => (
              <IconButton
                key={command}
                type="button"
                color="tonal"
                icon={icon}
                aria-label={label}
                tooltip={label}
                aria-disabled={disabled}
                tabIndex={nativeFocusGroup ? undefined : activeCommand === command ? 0 : -1}
                onFocus={() => setActiveCommand(command)}
                onClick={() => onAction(command)}
              />
            ))}
          </ButtonGroup>
        </div>
      ))}
    </div>
  );
}
