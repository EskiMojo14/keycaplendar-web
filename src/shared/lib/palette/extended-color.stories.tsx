import { argbFromHex, lstarFromArgb, lstarFromY } from "@material/material-color-utilities";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import BEMHelper from "react-bem-helper";
import { expect } from "storybook/test";

import { FilterChip } from "#/shared/components/chip";
import { ColorPicker } from "#/shared/components/color-picker";
import { useContrast } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { extendedColorTokens } from "./extended-color";

import "./extended-color.stories.css";

const bem = BEMHelper("extended-color-story");
const equalContrastLuminance = 17.913;

function subscribeToContrast(callback: () => void): () => void {
  const preference = window.matchMedia("(prefers-contrast: more)");
  preference.addEventListener("change", callback);
  return () => preference.removeEventListener("change", callback);
}

function prefersHighContrast(): boolean {
  return window.matchMedia("(prefers-contrast: more)").matches;
}

function ExtendedColorDemo() {
  const [hex, setHex] = useState("#f44336");
  const [selected, setSelected] = useState(false);
  const { contrast } = useContrast();
  const systemHighContrast = useSyncExternalStore(
    subscribeToContrast,
    prefersHighContrast,
    () => false,
  );
  const selectedContrast =
    contrast === "system" ? (systemHighContrast ? "high" : "standard") : contrast;
  const tokens = extendedColorTokens(hex, selectedContrast);
  const swatchStyle: CSSProperties & {
    "--swatch-color": string;
    "--swatch-contrast-fallback": string;
  } = {
    "--swatch-color": hex,
    "--swatch-contrast-fallback":
      lstarFromArgb(argbFromHex(hex)) > lstarFromY(equalContrastLuminance) ? "black" : "white",
  };
  const swatches = [
    { name: "color", background: tokens.color, foreground: tokens.onColor },
    { name: "onColor", background: tokens.onColor, foreground: tokens.color },
    {
      name: "colorContainer",
      background: tokens.colorContainer,
      foreground: tokens.onColorContainer,
    },
    {
      name: "onColorContainer",
      background: tokens.onColorContainer,
      foreground: tokens.colorContainer,
    },
  ];

  return (
    <div {...bem()}>
      <header>
        <h1>Extended colour tokens</h1>
        <p>Choose a colour and use the theme and contrast controls to compare its roles.</p>
      </header>
      <section aria-label="Generated colour tokens" {...bem({ element: "swatches" })}>
        {swatches.map(({ name, background, foreground }) => (
          <div
            key={name}
            {...bem({ element: "swatch" })}
            style={{ backgroundColor: background, color: foreground }}
          >
            <span>{name}</span>
            <code>{background}</code>
          </div>
        ))}
      </section>
      <section {...bem({ element: "preview" })}>
        <h2>Colour chip preview</h2>
        <FilterChip
          {...bem({ element: "chip" })}
          selected={selected}
          onClick={() => setSelected(!selected)}
          style={{
            backgroundColor: selected ? tokens.color : tokens.colorContainer,
            color: selected ? tokens.onColor : tokens.onColorContainer,
          }}
        >
          <span {...bem({ element: "chip-swatch" })} style={swatchStyle} aria-hidden="true">
            {selected && <MdSymbol size={16}>check</MdSymbol>}
          </span>
          Colour code
        </FilterChip>
      </section>
      <ColorPicker label="Source colour" value={hex} onValueChange={setHex} />
    </div>
  );
}

const meta = preview.meta({
  title: "Foundations/Extended Colour",
  component: ExtendedColorDemo,
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        component:
          "Generate four Material extended colour roles from a hex colour. Use the theme and contrast controls to compare the resulting tokens.",
      },
    },
  },
});

export const ColourTokens = meta.story();

export const ColourInteraction = ColourTokens.extend({
  tags: ["!dev"],
  play: async ({ canvas, userEvent }) => {
    const swatches = canvas.getByRole("region", { name: "Generated colour tokens" });
    const original = swatches.textContent;
    if (!original) throw new Error("Missing generated colour tokens");
    const field = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.clear(field);
    await userEvent.type(field, "#336699");
    await userEvent.tab();
    await expect(field).toHaveValue("#336699");
    await expect(swatches).not.toHaveTextContent(original);
    await expect(canvas.getByText("onColorContainer")).toBeVisible();
    const chip = canvas.getByRole("button", { name: "Colour code" });
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard(" ");
    await expect(chip).toHaveAttribute("aria-pressed", "false");
  },
});
