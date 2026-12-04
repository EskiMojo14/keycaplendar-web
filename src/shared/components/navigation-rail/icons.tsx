import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { MdSymbol, type MdSymbolProps } from "#/shared/components/symbol";

const iconBem = BEMHelper("navigation-icon");

export type ExploreNavigationIconProps = Omit<MdSymbolProps, "children">;

/** The `explore` symbol, whose compass swings briefly when its destination becomes current. */
export function ExploreNavigationIcon({ className, ...props }: ExploreNavigationIconProps) {
  return (
    <MdSymbol {...props} {...iconBem({ modifier: "explore", extra: className })}>
      explore
    </MdSymbol>
  );
}

export type SearchNavigationIconProps = Omit<MdSymbolProps, "children">;

/** The `search` symbol, which briefly scans, tilts and enlarges when selected. */
export function SearchNavigationIcon({ className, ...props }: SearchNavigationIconProps) {
  return (
    <MdSymbol {...props} canFill={false} {...iconBem({ modifier: "search", extra: className })}>
      search
    </MdSymbol>
  );
}

export type AdminNavigationIconProps = Omit<MdSymbolProps, "children">;

/** The admin shield briefly tilts and settles when its destination becomes current. */
export function AdminNavigationIcon({ className, ...props }: AdminNavigationIconProps) {
  return (
    <MdSymbol {...props} {...iconBem({ modifier: "admin", extra: className })}>
      admin_panel_settings
    </MdSymbol>
  );
}

export type MySetsNavigationIconProps = Omit<MdSymbolProps, "children">;

/** The `bookmark` symbol, which briefly stretches downward when its destination becomes current. */
export function MySetsNavigationIcon({ className, ...props }: MySetsNavigationIconProps) {
  return (
    <MdSymbol {...props} {...iconBem({ modifier: "my-sets", extra: className })}>
      bookmark
    </MdSymbol>
  );
}

export type BarChartNavigationIconProps = ComponentPropsWithRef<"span">;

/** The `bar_chart` symbol, whose bars bounce when its destination becomes current. */
export function BarChartNavigationIcon({ className, ...props }: BarChartNavigationIconProps) {
  return (
    <span {...props} {...iconBem({ modifier: "bar-chart", extra: className })} aria-hidden="true">
      <MdSymbol canFill={false} {...iconBem({ element: "bar", modifier: "start" })}>
        bar_chart
      </MdSymbol>
      <MdSymbol canFill={false} {...iconBem({ element: "bar", modifier: "middle" })}>
        bar_chart
      </MdSymbol>
      <MdSymbol canFill={false} {...iconBem({ element: "bar", modifier: "end" })}>
        bar_chart
      </MdSymbol>
    </span>
  );
}
