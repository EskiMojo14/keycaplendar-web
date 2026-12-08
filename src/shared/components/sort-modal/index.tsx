import { useId, type ReactNode } from "react";
import bem from "react-bem-helper";

import { Badge, BadgedBox } from "#/shared/components/badge";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MenuSheet } from "#/shared/components/menu";
import { Switch } from "#/shared/components/switch";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import { sortDirSchema, type SortDir } from "#/shared/lib/sort";

import * as copy from "./copy";

const sortBem = bem("sort-modal");

export interface SortOrderOption {
  label: string;
  icon?: ReactNode;
}

export interface SortOption<Value extends string> {
  value: Value;
  label: string;
  icon?: ReactNode;
  defaultOrder: SortDir;
  order?: Record<SortDir, SortOrderOption>;
}

export interface SortSelection<Value extends string> {
  sortBy: Value;
  sortDir: SortDir;
}

export interface SortModalProps<Value extends string> extends SortSelection<Value> {
  label: string;
  sortByLabel: string;
  orderLabel: string;
  options: ReadonlyArray<SortOption<Value>>;
  onChange: (selection: SortSelection<Value>) => void;
  modified?: boolean;
  grouping?: {
    label: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
  };
}

export function SortModal<Value extends string>({
  label,
  sortByLabel,
  orderLabel,
  options,
  sortBy,
  sortDir,
  onChange,
  modified = false,
  grouping,
}: SortModalProps<Value>) {
  const groupingId = useId();
  const groupingLabelId = useId();
  const selectedOption = options.find((option) => option.value === sortBy);
  if (!selectedOption) throw new Error(`Unknown sort option: ${sortBy}`);

  return (
    <MenuSheet
      {...sortBem()}
      // The sheet contains ordinary controls rather than a menu.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={label}
      // MenuSheet calls this render prop; it is not a nested React component.
      // oxlint-disable-next-line react/no-unstable-nested-components
      trigger={(props) => (
        <IconButton
          {...props}
          aria-label={label}
          aria-description={modified ? copy.modified : undefined}
          tooltip={label}
          tooltipOpts={{ placement: "bottom" }}
          color="standard"
          icon={
            <BadgedBox badge={modified && <Badge />}>
              <MdSymbol>sort</MdSymbol>
            </BadgedBox>
          }
        />
      )}
    >
      <AutocompleteField
        label={sortByLabel}
        options={options}
        value={sortBy}
        leadingIcon={selectedOption.icon}
        onValueChange={(nextSortBy) => {
          if (!nextSortBy || nextSortBy === sortBy) return;
          const nextOption = options.find((option) => option.value === nextSortBy);
          if (!nextOption) throw new Error(`Unknown sort option: ${nextSortBy}`);
          onChange({ sortBy: nextSortBy, sortDir: nextOption.defaultOrder });
        }}
      />
      {selectedOption.order && (
        <div {...sortBem({ element: "order" })}>
          <ButtonGroup variant="connected" size="small" aria-label={orderLabel}>
            {sortDirSchema.options.map((direction) => {
              const option = selectedOption.order?.[direction];
              if (!option) return null;
              return (
                <Button
                  key={direction}
                  type="button"
                  color="tonal"
                  selected={sortDir === direction}
                  icon={option.icon}
                  onClick={(event) => {
                    if (sortDir === direction) {
                      event.preventDefault();
                      return;
                    }
                    onChange({ sortBy, sortDir: direction });
                  }}
                >
                  {option.label}
                </Button>
              );
            })}
          </ButtonGroup>
        </div>
      )}
      {grouping && (
        <div {...sortBem({ element: "grouping" })}>
          <label htmlFor={groupingId} id={groupingLabelId}>
            {grouping.label}
          </label>
          <Switch
            id={groupingId}
            aria-labelledby={groupingLabelId}
            checked={grouping.checked}
            disabled={grouping.disabled}
            onCheckedChange={grouping.onChange}
            selectedIcon={<MdSymbol>group_work</MdSymbol>}
            unselectedIcon={<MdSymbol>group_work</MdSymbol>}
          />
        </div>
      )}
    </MenuSheet>
  );
}
