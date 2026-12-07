import { argbFromHex, lstarFromArgb, lstarFromY } from "@material/material-color-utilities";
import { radEventListeners } from "rad-event-listeners";
import {
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import BEMHelper from "react-bem-helper";
import { expect, waitFor } from "storybook/test";

import { FilterChip } from "#/shared/components/chip";
import { ColorPicker } from "#/shared/components/color-picker";
import { useContrast } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import "./extended-color.stories.css";

const bem = BEMHelper("extended-color-story");
const equalContrastLuminance = 17.913;

const colourSwatches = [
  {
    name: "color",
    backgroundProperty: "--md-extended-color-color",
    foregroundProperty: "--md-extended-color-on-color",
  },
  {
    name: "onColor",
    backgroundProperty: "--md-extended-color-on-color",
    foregroundProperty: "--md-extended-color-color",
  },
  {
    name: "colorContainer",
    backgroundProperty: "--md-extended-color-color-container",
    foregroundProperty: "--md-extended-color-on-color-container",
  },
  {
    name: "onColorContainer",
    backgroundProperty: "--md-extended-color-on-color-container",
    foregroundProperty: "--md-extended-color-color-container",
  },
];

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
  const deferredHex = useDeferredValue(hex);
  const paletteHex = deferredHex.slice(1);
  const stylesheetUrl = `/extended-colors/v1/${paletteHex}.css`;
  const previewRef = useRef<HTMLDivElement>(null);
  const [tokenValues, setTokenValues] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState(false);
  const { contrast } = useContrast();
  const systemHighContrast = useSyncExternalStore(
    subscribeToContrast,
    prefersHighContrast,
    () => false,
  );
  useEffect(() => {
    const element = previewRef.current;
    if (!element) return undefined;
    const stylesheet = document.querySelector<HTMLLinkElement>(
      `link[rel="stylesheet"][href="${stylesheetUrl}"]`,
    );
    if (!stylesheet) throw new Error("Missing the extended-colour stylesheet link");

    const updateTokenValues = () => {
      const styles = getComputedStyle(element);
      const values = Object.fromEntries(
        colourSwatches.map(({ backgroundProperty }) => [
          backgroundProperty,
          styles.getPropertyValue(backgroundProperty).trim(),
        ]),
      );
      setTokenValues(values);
    };

    updateTokenValues();
    return radEventListeners(
      stylesheet,
      {
        load: updateTokenValues,
        error: () => console.warn("Could not load the extended-colour stylesheet.", stylesheetUrl),
      },
      { once: true },
    );
    // Inherited contrast changes invalidate these DOM-derived values.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [stylesheetUrl, contrast, systemHighContrast]);

  const swatchStyle: CSSProperties & {
    "--swatch-color": string;
    "--swatch-contrast-fallback": string;
  } = {
    "--swatch-color": hex,
    "--swatch-contrast-fallback":
      lstarFromArgb(argbFromHex(hex)) > lstarFromY(equalContrastLuminance) ? "black" : "white",
  };
  return (
    <div {...bem()} ref={previewRef} data-extended-color={paletteHex}>
      <link rel="stylesheet" href={stylesheetUrl} precedence="extended-color" />
      <header>
        <h1>Extended colour tokens</h1>
        <p>Choose a colour and use the theme and contrast controls to compare its roles.</p>
      </header>
      <section aria-label="Generated colour tokens" {...bem({ element: "swatches" })}>
        {colourSwatches.map(({ name, backgroundProperty, foregroundProperty }) => (
          <div
            key={name}
            {...bem({ element: "swatch" })}
            style={{
              backgroundColor: `var(${backgroundProperty})`,
              color: `var(${foregroundProperty})`,
            }}
          >
            <span>{name}</span>
            <code>{tokenValues[backgroundProperty]}</code>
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
            backgroundColor: selected
              ? "var(--md-extended-color-color)"
              : "var(--md-extended-color-color-container)",
            color: selected
              ? "var(--md-extended-color-on-color)"
              : "var(--md-extended-color-on-color-container)",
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
          "Load four Material extended colour roles from the extended-colour stylesheet endpoint. Use the theme and contrast controls to compare the resulting tokens.",
      },
    },
  },
});

export const ColourTokens = meta.story();

export const ColourInteraction = ColourTokens.extend({
  tags: ["!dev"],
  play: async ({ canvas, userEvent }) => {
    const swatches = canvas.getByRole("region", { name: "Generated colour tokens" });
    await waitFor(() => expect(swatches).toHaveTextContent("light-dark("));
    const original = swatches.textContent;
    if (!original) throw new Error("Missing generated colour tokens");
    const field = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.clear(field);
    await userEvent.type(field, "#336699");
    await userEvent.tab();
    await expect(field).toHaveValue("#336699");
    await waitFor(() => expect(swatches).not.toHaveTextContent(original));
    await expect(canvas.getByText("onColorContainer")).toBeVisible();
    const chip = canvas.getByRole("button", { name: "Colour code" });
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard(" ");
    await expect(chip).toHaveAttribute("aria-pressed", "false");
  },
});
