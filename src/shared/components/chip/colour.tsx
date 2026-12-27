import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";

import { DisplayChip } from "./display";

export interface ColourChipProps extends Omit<ComponentPropsWithRef<"span">, "children" | "color"> {
  children: string;
  hex: string;
  suspendPalette?: boolean;
  tonal?: boolean;
}

const hexPattern = /^#[0-9a-f]{6}$/;
const bem = BEMHelper("colour-chip");

function getPaletteHex(hex: string) {
  if (hex.length !== 7 || !hexPattern.test(hex)) {
    throw new RangeError("Colour must be an opaque sRGB colour in lowercase #rrggbb format");
  }

  return hex.slice(1);
}

export function ColourChip({
  children,
  hex,
  suspendPalette = false,
  tonal = false,
  className,
  style,
  ...props
}: ColourChipProps) {
  const paletteHex = getPaletteHex(hex);
  const tonalRolePrefix = tonal ? "tonal-" : "";
  const foreground = `--md-extended-color-${tonalRolePrefix}on-color-container`;

  return (
    <>
      <link
        rel="stylesheet"
        href={`/extended-colors/v1/${paletteHex}.css`}
        precedence={suspendPalette ? "extended-color" : undefined}
      />
      <DisplayChip
        {...props}
        {...bem({ extra: className })}
        data-extended-color={paletteHex}
        style={{
          "--chip-display-background": `var(--md-extended-color-${tonalRolePrefix}color-container)`,
          "--chip-display-foreground": `var(${foreground})`,
          "--chip-display-foreground-is-light": schemeLightnessValue(foreground),
          ...style,
        }}
        icon={<span {...bem("swatch")} style={{ backgroundColor: hex }} />}
      >
        {children}
      </DisplayChip>
    </>
  );
}
