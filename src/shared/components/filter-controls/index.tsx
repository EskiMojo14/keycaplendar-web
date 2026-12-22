import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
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
  value: ReadonlyArray<Value> | undefined;
  onChange: (value: ReadonlyArray<Value> | undefined) => void;
  icon?: React.ReactNode;
}

export function FilterControls<Value extends string>({
  label,
  options,
  value,
  onChange,
  icon,
}: FilterControlsProps<Value>) {
  const available = options.filter((option) => !option.disabled).map((option) => option.value);
  const selected = value ?? available;
  return (
    <div {...bem()}>
      <AutocompleteField
        variant="outlined"
        label={label}
        leadingIcon={icon}
        options={options}
        multiple
        value={selected}
        onValueChange={(next) => {
          const allSelected =
            available.length > 0 &&
            next.length === available.length &&
            available.every((item) => next.includes(item));
          onChange(allSelected ? undefined : next);
        }}
        formatSelection={(items) => {
          if (value === undefined) return copy.allSelected;
          if (items.length === 0) return copy.noneSelected;
          const labels = items.slice(0, 2).map((item) => item.label);
          const remaining = items.length - labels.length;
          return `${labels.join(", ")}${remaining > 0 ? `, ${copy.more(remaining)}` : ""}`;
        }}
      />
      <div {...bem({ element: "actions" })}>
        <ButtonGroup variant="connected" size="small" aria-label={copy.selectionActions(label)}>
          <Button
            type="button"
            color="tonal"
            icon={<MdSymbol>all_inclusive</MdSymbol>}
            aria-label={copy.selectAll(label)}
            onClick={() => onChange(undefined)}
          >
            {copy.all}
          </Button>
          <Button
            type="button"
            color="tonal"
            icon={<MdSymbol>block</MdSymbol>}
            aria-label={copy.selectNone(label)}
            onClick={() => onChange([])}
          >
            {copy.none}
          </Button>
          <Button
            type="button"
            color="tonal"
            icon={<MdSymbol>swap_horiz</MdSymbol>}
            aria-label={copy.invertSelection(label)}
            onClick={() => {
              const inverted = available.filter((item) => !selected.includes(item));
              onChange(
                inverted.length === available.length && available.length > 0 ? undefined : inverted,
              );
            }}
          >
            {copy.invert}
          </Button>
        </ButtonGroup>
      </div>
    </div>
  );
}
