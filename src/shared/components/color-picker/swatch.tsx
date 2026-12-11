import { useId } from "react";
import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "./copy";

const swatchBem = BEMHelper("color-swatch");

interface ColorSwatchProps extends Omit<ComponentPropsWithRef<"input">, "type" | "value"> {
  value: string;
  hasColour?: boolean;
}

export function ColorSwatch({ value, hasColour = true, ...props }: ColorSwatchProps) {
  const descriptionId = useId();
  return (
    <span {...swatchBem()} style={{ backgroundColor: hasColour ? value : undefined }}>
      <input
        {...props}
        {...swatchBem({ element: "input" })}
        type="color"
        aria-label={copy.chooseColor}
        aria-describedby={hasColour ? undefined : descriptionId}
        value={value}
      />
      {!hasColour && (
        <span id={descriptionId} hidden>
          {copy.noValidColour}
        </span>
      )}
    </span>
  );
}
