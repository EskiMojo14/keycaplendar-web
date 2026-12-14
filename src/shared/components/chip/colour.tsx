import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";

import { StatusChip } from "./status";

export interface ColourChipProps extends Omit<ComponentPropsWithRef<"span">, "children" | "color"> {
  children: string;
  hex: string;
}

const hexPattern = /^#[0-9a-f]{6}$/;
const foreground = "--md-extended-color-on-color-container";
const bem = BEMHelper("colour-chip");

export function ColourChip({ children, hex, className, style, ...props }: ColourChipProps) {
  if (hex.length !== 7 || !hexPattern.test(hex)) {
    throw new RangeError("Colour must be an opaque sRGB colour in lowercase #rrggbb format");
  }

  const paletteHex = hex.slice(1);
  return (
    <>
      <link
        rel="stylesheet"
        href={`/extended-colors/v1/${paletteHex}.css`}
        precedence="extended-color"
      />
      <StatusChip
        {...props}
        {...bem({ extra: className })}
        data-extended-color={paletteHex}
        style={{
          "--chip-status-background": "var(--md-extended-color-color-container)",
          "--chip-status-foreground": `var(${foreground})`,
          "--chip-status-foreground-is-light": schemeLightnessValue(foreground),
          ...style,
        }}
        icon={<span {...bem("swatch")} style={{ backgroundColor: hex }} />}
      >
        {children}
      </StatusChip>
    </>
  );
}
