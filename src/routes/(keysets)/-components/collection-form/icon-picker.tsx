import { useState, type KeyboardEvent } from "react";
import BEMHelper from "react-bem-helper";

import { CollectionSymbol } from "#/routes/(keysets)/-components/collection-symbol";
import { IconButton } from "#/shared/components/buttons/icon-button";
import type { CollectionIcon } from "#/shared/lib/keysets/collections";
import { Constants } from "#types/supabase";

import * as copy from "./copy";

const bem = BEMHelper("collection-icon-picker");
const icons = Constants.public.Enums.collection_icon;
const columns = 4;

function nextIndex(key: string, index: number, rtl: boolean) {
  switch (key) {
    case "ArrowRight":
    case "ArrowLeft": {
      const step = (key === "ArrowRight") === rtl ? -1 : 1;
      return (index + step + icons.length) % icons.length;
    }
    case "ArrowDown":
      return index + columns < icons.length ? index + columns : index;
    case "ArrowUp":
      return index >= columns ? index - columns : index;
    case "Home":
      return 0;
    case "End":
      return icons.length - 1;
    default:
      return undefined;
  }
}

function navigate(event: KeyboardEvent<HTMLFieldSetElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  const index = buttons.findIndex((button) => button === event.target);
  if (index < 0) return;
  const next = nextIndex(
    event.key,
    index,
    getComputedStyle(event.currentTarget).direction === "rtl",
  );
  if (next === undefined) return;
  event.preventDefault();
  buttons[next]?.focus();
}

export interface IconPickerProps {
  value: CollectionIcon | undefined;
  onValueChange: (icon: CollectionIcon) => void;
  disabled?: boolean;
}

/**
 * Chooses the symbol for a collection. One is always selected. The grid is a single tab stop, and
 * arrow keys move between its buttons without choosing them.
 */
export function IconPicker({ value, onValueChange, disabled }: IconPickerProps) {
  const [focused, setFocused] = useState<CollectionIcon>();

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Handles its buttons' arrow keys without being focusable itself.
    <fieldset
      {...bem()}
      disabled={disabled}
      onKeyDown={navigate}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(undefined);
      }}
    >
      <legend>{copy.icon.legend}</legend>
      <div {...bem("options")} style={{ "--columns": columns }}>
        {icons.map((icon) => (
          <IconButton
            key={icon}
            color="tonal"
            icon={<CollectionSymbol icon={icon} />}
            tooltip={copy.icon.options[icon]}
            selected={icon === value}
            tabIndex={icon === (focused ?? value ?? icons[0]) ? 0 : -1}
            onFocus={() => setFocused(icon)}
            onClick={() => onValueChange(icon)}
          />
        ))}
      </div>
    </fieldset>
  );
}
