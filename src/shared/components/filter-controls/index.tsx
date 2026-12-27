import { useRef } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import {
  AutocompleteField,
  type AutocompleteFieldOption,
} from "#/shared/components/text-field/autocomplete-field";

import * as copy from "./copy";

const bem = BEMHelper("filter-controls");

export interface FilterControlsProps<Value extends string> {
  label: string;
  options: ReadonlyArray<AutocompleteFieldOption<Value>>;
  /** The chosen values, or `undefined` for no filter. */
  value: ReadonlyArray<Value> | undefined;
  /** Receives `undefined` when nothing is left chosen, never an empty array. */
  onChange: (value: ReadonlyArray<Value> | undefined) => void;
  /** Shown while nothing is chosen. Defaults to "Any". */
  emptyText?: string;
  icon?: React.ReactNode;
}

export function FilterControls<Value extends string>({
  label,
  options,
  value = [],
  onChange,
  emptyText = copy.any,
  icon,
}: FilterControlsProps<Value>) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div {...bem()}>
      <AutocompleteField
        ref={inputRef}
        variant="outlined"
        label={label}
        leadingIcon={icon}
        options={options}
        multiple
        value={value}
        onValueChange={(next) => onChange(next.length ? next : undefined)}
        formatSelection={(items) => {
          if (items.length === 0) return emptyText;
          const labels = items.slice(0, 2).map((item) => item.label);
          const remaining = items.length - labels.length;
          return `${labels.join(", ")}${remaining > 0 ? `, ${copy.more(remaining)}` : ""}`;
        }}
      />
      <IconButton
        type="button"
        color="standard"
        tooltip={copy.clear}
        tooltipAsLabel={false}
        aria-label={copy.clearSelection(label)}
        icon={<MdSymbol>cancel</MdSymbol>}
        disabled={!value.length}
        onClick={() => {
          // Clearing disables this button, which would otherwise drop keyboard focus.
          inputRef.current?.focus();
          onChange(undefined);
        }}
      />
    </div>
  );
}
