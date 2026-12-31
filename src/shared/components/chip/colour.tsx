import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { useCopyText } from "#/shared/hooks/use-copy-text";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";

import * as copy from "./copy";
import { DisplayChip } from "./display";

export interface ColourChipProps extends Omit<ComponentPropsWithRef<"span">, "children" | "color"> {
  children: string;
  hex: string;
  /** Adds a button that copies the hex. */
  copyable?: boolean;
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

function CopyHexButton({ hex }: Pick<ColourChipProps, "hex">) {
  const copyText = useCopyText();

  return (
    <IconButton
      {...bem("copy")}
      color="standard"
      size="extra-small"
      tooltip={copy.copyHex(hex)}
      icon={<MdSymbol>content_copy</MdSymbol>}
      onClick={() =>
        void copyText(hex, { copied: copy.hexCopied(hex), error: copy.copyHexError(hex) })
      }
    />
  );
}

export function ColourChip({
  children,
  hex,
  copyable = false,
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
          "--_chip-display-background": `var(--md-extended-color-${tonalRolePrefix}color-container)`,
          "--_chip-display-foreground": `var(${foreground})`,
          "--_chip-display-foreground-is-light": schemeLightnessValue(foreground),
          ...style,
        }}
        icon={<span {...bem("swatch")} style={{ backgroundColor: hex }} />}
        action={copyable && <CopyHexButton hex={hex} />}
      >
        {children}
      </DisplayChip>
    </>
  );
}
