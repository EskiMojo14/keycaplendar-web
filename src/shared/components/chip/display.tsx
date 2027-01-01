import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import type { ExtendedColor } from "#/shared/constants/colors";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";

const bem = BEMHelper("chip");

export interface DisplayChipProps extends Omit<
  ComponentPropsWithRef<"span">,
  "children" | "color"
> {
  children: string;
  color?: ExtendedColor;
  icon?: ReactNode;
  /** A trailing control, such as a copy button. */
  action?: ReactNode;
}

export function DisplayChip({
  action,
  children,
  color = "blue-grey",
  icon,
  className,
  style,
  ...props
}: DisplayChipProps) {
  // The label carries the meaning, so the colour can follow the surrounding palette and its style.
  const foreground = `--md-extended-color-${color}-harmonized-styled-on-color-container`;
  const colorStyle = {
    "--_chip-display-background": `var(--md-extended-color-${color}-harmonized-styled-color-container)`,
    "--_chip-display-foreground": `var(${foreground})`,
    "--_chip-display-foreground-is-light": schemeLightnessValue(foreground),
  };

  return (
    <span
      {...props}
      {...bem({ modifiers: ["display", ...(icon ? ["with-icon"] : [])], extra: className })}
      style={{ ...colorStyle, ...style }}
    >
      {icon && (
        <span {...bem("icon")} aria-hidden="true">
          {icon}
        </span>
      )}
      <span {...bem("label")}>{children}</span>
      {action}
    </span>
  );
}
