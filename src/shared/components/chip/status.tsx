import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import type { ExtendedColor } from "#/shared/constants/colors";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";

const bem = BEMHelper("chip");

export interface StatusChipProps extends Omit<ComponentPropsWithRef<"span">, "children" | "color"> {
  children: string;
  color?: ExtendedColor;
  icon?: ReactNode;
}

export function StatusChip({
  children,
  color = "blue-grey",
  icon,
  className,
  style,
  ...props
}: StatusChipProps) {
  // Status colours are semantic, so they follow the surrounding palette's hue.
  const foreground = `--md-extended-color-${color}-harmonized-on-color-container`;
  const colorStyle = {
    "--chip-status-background": `var(--md-extended-color-${color}-harmonized-color-container)`,
    "--chip-status-foreground": `var(${foreground})`,
    "--chip-status-foreground-is-light": schemeLightnessValue(foreground),
  };

  return (
    <span
      {...props}
      {...bem({ modifiers: ["status", ...(icon ? ["with-icon"] : [])], extra: className })}
      style={{ ...colorStyle, ...style }}
    >
      {icon && (
        <span {...bem("icon")} aria-hidden="true">
          {icon}
        </span>
      )}
      <span {...bem("label")}>{children}</span>
    </span>
  );
}
