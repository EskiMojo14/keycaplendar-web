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

export type MySetsNavigationIconProps = Omit<MdSymbolProps, "children">;

/** The `bookmark` symbol, which briefly stretches downward when its destination becomes current. */
export function MySetsNavigationIcon({ className, ...props }: MySetsNavigationIconProps) {
  return (
    <MdSymbol {...props} {...iconBem({ modifier: "my-sets", extra: className })}>
      bookmark
    </MdSymbol>
  );
}

export type BarChartNavigationIconProps = ComponentPropsWithRef<"svg">;

/**
 * Material Symbols Rounded `bar_chart` (identical filled and outlined, weight 400,
 * grade 0, optical size 24), split into bars so they can bounce when the
 * destination becomes current.
 */
export function BarChartNavigationIcon({ className, ...props }: BarChartNavigationIconProps) {
  return (
    <svg
      {...props}
      {...iconBem({ modifier: "bar-chart", extra: className })}
      viewBox="0 -960 960 960"
      width="24"
      height="24"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        {...iconBem({ element: "bar", modifier: "start" })}
        x="160"
        y="-600"
        width="160"
        height="440"
        rx="40"
      />
      <rect
        {...iconBem({ element: "bar", modifier: "middle" })}
        x="400"
        y="-800"
        width="160"
        height="640"
        rx="40"
      />
      <rect
        {...iconBem({ element: "bar", modifier: "end" })}
        x="640"
        y="-440"
        width="160"
        height="280"
        rx="40"
      />
    </svg>
  );
}
