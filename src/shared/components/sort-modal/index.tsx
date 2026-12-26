import { useEffect, useState } from "react";
import bem from "react-bem-helper";

import { Badge, BadgedBox } from "#/shared/components/badge";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { LazyContent } from "#/shared/components/lazy-content";
import { MenuSheet } from "#/shared/components/menu";
import type { SortControlsProps } from "#/shared/components/sort-controls";
import { MdSymbol } from "#/shared/components/symbol";
import { lazyModule } from "#/shared/lib/loading/lazy-module";
import { onPageIdle } from "#/shared/lib/loading/on-page-idle";

import * as copy from "./copy";

export type {
  SortGrouping,
  SortOption,
  SortOrderOption,
  SortSelection,
} from "#/shared/components/sort-controls";

const sortBem = bem("sort-modal");
const sortControls = lazyModule(() => import("#/shared/components/sort-controls"));

export interface SortModalProps<
  Value extends string,
  GroupValue extends string = string,
> extends SortControlsProps<Value, GroupValue> {
  label: string;
  modified?: boolean;
}

export function SortModal<Value extends string, GroupValue extends string = string>({
  label,
  modified = false,
  ...controls
}: SortModalProps<Value, GroupValue>) {
  // The controls bring in the autocomplete field, so they load apart from the trigger.
  // Until the popover opens they render only once loaded, so it never opens on an earlier failure.
  const [prepared, setPrepared] = useState(false);
  const prepare = async () => {
    if (await sortControls.preload()) setPrepared(true);
  };

  // A tap gives no warning before opening, so the controls also load once the page is idle.
  useEffect(() => {
    if (prepared) return undefined;
    return onPageIdle(async () => {
      if (await sortControls.preload()) setPrepared(true);
    });
  }, [prepared]);

  return (
    <MenuSheet
      {...sortBem()}
      // The sheet contains ordinary controls rather than a menu.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={label}
      onOpenChange={() => setPrepared(true)}
      // MenuSheet calls this render prop; it is not a nested React component.
      // oxlint-disable-next-line react/no-unstable-nested-components
      trigger={(props) => (
        <IconButton
          {...props}
          aria-description={modified ? copy.modified : undefined}
          tooltip={label}
          tooltipOpts={{ placement: "bottom" }}
          color="standard"
          onPointerEnter={prepare}
          onFocus={prepare}
          icon={
            <BadgedBox badge={modified && <Badge />}>
              <MdSymbol>sort</MdSymbol>
            </BadgedBox>
          }
        />
      )}
    >
      {prepared && (
        <LazyContent module={sortControls}>
          {({ SortControls }) => <SortControls {...controls} />}
        </LazyContent>
      )}
    </MenuSheet>
  );
}
