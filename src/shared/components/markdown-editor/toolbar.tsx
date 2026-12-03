import { useHydrated } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Menu, MenuItem } from "#/shared/components/menu";
import type { MenuTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";
import { headingLevels } from "./formatting";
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
      { menu: "heading", label: copy.heading, icon: <MdSymbol>title</MdSymbol> },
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

type ToolbarAction = (typeof groups)[number]["actions"][number];
type ToolbarControl = MarkdownCommand | "heading";

interface MarkdownToolbarProps {
  controlId: string;
  disabled: boolean;
  onAction: (command: MarkdownCommand) => void;
}

export function MarkdownToolbar({ controlId, disabled, onAction }: MarkdownToolbarProps) {
  const hydrated = useHydrated();
  const nativeFocusGroup = hydrated && "focusGroup" in HTMLElement.prototype;
  const [activeControl, setActiveControl] = useState<ToolbarControl>("bold");
  const headingMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (disabled) headingMenuRef.current?.hidePopover();
  }, [disabled]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    // The heading menu's popover lives inside the toolbar but owns its own keys.
    if (event.target instanceof Element && event.target.closest('[role="menu"]')) return;
    // The toolbar, rather than each ButtonGroup, owns cross-group navigation.
    event.stopPropagation();
    if (nativeFocusGroup) return;
    if (!(event.target instanceof HTMLButtonElement)) return;
    const controls = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([role='menuitem'])"),
    ];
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

  function renderButton(
    control: ToolbarControl,
    label: string,
    icon: ReactNode,
    buttonProps: MenuTriggerProps | { onClick: () => void },
  ) {
    return (
      <IconButton
        key={control}
        type="button"
        color="tonal"
        icon={icon}
        aria-label={label}
        tooltip={label}
        aria-disabled={disabled}
        tabIndex={nativeFocusGroup ? undefined : activeControl === control ? 0 : -1}
        onFocus={() => setActiveControl(control)}
        {...buttonProps}
      />
    );
  }

  function renderAction(action: ToolbarAction) {
    if ("command" in action) {
      return renderButton(action.command, action.label, action.icon, {
        onClick: () => onAction(action.command),
      });
    }
    return (
      <Menu
        key={action.menu}
        ref={headingMenuRef}
        {...{ focusgroup: "none" }}
        trigger={(props) => renderButton(action.menu, action.label, action.icon, props)}
      >
        {headingLevels.map((level) => (
          <MenuItem
            key={level}
            icon={<MdSymbol>{`format_h${level}`}</MdSymbol>}
            onClick={() => onAction(`heading${level}`)}
          >
            {copy.headingLevel(level)}
          </MenuItem>
        ))}
      </Menu>
    );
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
      {groups.map((group) => (
        <ButtonGroup key={group.label} size="extra-small" aria-label={group.label}>
          {group.actions.map(renderAction)}
        </ButtonGroup>
      ))}
    </div>
  );
}
