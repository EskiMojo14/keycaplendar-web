import type { CSSProperties } from "react";
import { expect } from "storybook/test";

import preview from "#storybook/preview";

import "./theme.stories.css";

type Swatch = {
  label: string;
  background: string;
  foreground: string;
  namespace?: "sys" | "extended";
};

const accents = ["primary", "secondary", "tertiary"] as const;
type Accent = (typeof accents)[number] | "error";
const extendedColors = [
  "red",
  "pink",
  "purple",
  "deep-purple",
  "indigo",
  "blue",
  "light-blue",
  "cyan",
  "teal",
  "green",
  "light-green",
  "lime",
  "yellow",
  "amber",
  "orange",
  "deep-orange",
  "brown",
  "grey",
  "blue-grey",
] as const;
const surfaces: Array<Swatch> = [
  { label: "Surface Dim", background: "surface-dim", foreground: "on-surface" },
  { label: "Surface", background: "surface", foreground: "on-surface" },
  { label: "Surface Bright", background: "surface-bright", foreground: "on-surface" },
];
const containers: Array<Swatch> = [
  {
    label: "Surf. Container Lowest",
    background: "surface-container-lowest",
    foreground: "on-surface",
  },
  { label: "Surf. Container Low", background: "surface-container-low", foreground: "on-surface" },
  { label: "Surf. Container", background: "surface-container", foreground: "on-surface" },
  { label: "Surf. Container High", background: "surface-container-high", foreground: "on-surface" },
  {
    label: "Surf. Container Highest",
    background: "surface-container-highest",
    foreground: "on-surface",
  },
];
const outlines: Array<Swatch> = [
  { label: "On Surface", background: "on-surface", foreground: "surface" },
  { label: "On Surface Var.", background: "on-surface-variant", foreground: "surface-variant" },
  { label: "Outline", background: "outline", foreground: "surface" },
  { label: "Outline Variant", background: "outline-variant", foreground: "on-surface-variant" },
];
const inverse: Array<Swatch> = [
  { label: "Inverse Surface", background: "inverse-surface", foreground: "inverse-on-surface" },
  { label: "Inverse On Surface", background: "inverse-on-surface", foreground: "inverse-surface" },
  { label: "Inverse Primary", background: "inverse-primary", foreground: "inverse-surface" },
];

function ColorSwatch({ label, background, foreground, namespace = "sys" }: Swatch) {
  const style: CSSProperties = {
    backgroundColor: `var(--md-${namespace}-color-${background})`,
    color: `var(--md-${namespace}-color-${foreground})`,
  };

  return (
    <div className="theme-swatch" style={style} data-color-token={background}>
      {label}
    </div>
  );
}

function AccentColumn({ accent }: { accent: Accent }) {
  const label = accent.charAt(0).toUpperCase() + accent.slice(1);
  return (
    <section className="theme-accent" aria-label={`${label} colors`}>
      <ColorSwatch label={label} background={accent} foreground={`on-${accent}`} />
      <ColorSwatch label={`On ${label}`} background={`on-${accent}`} foreground={accent} />
      <ColorSwatch
        label={`${label} Container`}
        background={`${accent}-container`}
        foreground={`on-${accent}-container`}
      />
      <ColorSwatch
        label={`On ${label} Container`}
        background={`on-${accent}-container`}
        foreground={`${accent}-container`}
      />
    </section>
  );
}

function ThemePalette() {
  return (
    <main className="theme-palette">
      <div className="theme-accents">
        <div className="theme-accent-group">
          {accents.map((accent) => (
            <AccentColumn accent={accent} key={accent} />
          ))}
        </div>
        <AccentColumn accent="error" />
      </div>
      <div className="theme-surfaces">
        <section className="theme-surface-group" aria-label="Surface colors">
          <div className="theme-surface-row">
            {surfaces.map((swatch) => (
              <ColorSwatch key={swatch.background} {...swatch} />
            ))}
          </div>
          <div className="theme-container-row">
            {containers.map((swatch) => (
              <ColorSwatch key={swatch.background} {...swatch} />
            ))}
          </div>
          <div className="theme-outline-row">
            {outlines.map((swatch) => (
              <ColorSwatch key={swatch.background} {...swatch} />
            ))}
          </div>
        </section>
        <section className="theme-inverse-group" aria-label="Inverse and shadow colors">
          {inverse.map((swatch) => (
            <ColorSwatch key={swatch.background} {...swatch} />
          ))}
          <div className="theme-shadow-row">
            <div className="theme-swatch theme-scrim">Scrim</div>
            <div className="theme-swatch theme-shadow">Shadow</div>
          </div>
        </section>
      </div>
      <div className="theme-other-colors">
        <ColorSwatch label="Surface Tint" background="surface-tint" foreground="on-primary" />
        <ColorSwatch
          label="Surface Variant"
          background="surface-variant"
          foreground="on-surface-variant"
        />
        <section className="theme-background-pair" aria-label="Background colors">
          <ColorSwatch label="Background" background="background" foreground="on-background" />
          <ColorSwatch label="On Background" background="on-background" foreground="background" />
        </section>
      </div>
      <section className="theme-token-section" aria-labelledby="theme-fixed-heading">
        <h2 id="theme-fixed-heading">Fixed colors</h2>
        <div className="theme-fixed-grid">
          {accents.map((accent) => {
            const label = accent.charAt(0).toUpperCase() + accent.slice(1);
            return (
              <section className="theme-accent" aria-label={`${label} fixed colors`} key={accent}>
                <ColorSwatch
                  label={`${label} Fixed`}
                  background={`${accent}-fixed`}
                  foreground={`on-${accent}-fixed`}
                />
                <ColorSwatch
                  label={`On ${label} Fixed`}
                  background={`on-${accent}-fixed`}
                  foreground={`${accent}-fixed`}
                />
                <ColorSwatch
                  label={`${label} Fixed Dim`}
                  background={`${accent}-fixed-dim`}
                  foreground={`on-${accent}-fixed-variant`}
                />
                <ColorSwatch
                  label={`On ${label} Fixed Variant`}
                  background={`on-${accent}-fixed-variant`}
                  foreground={`${accent}-fixed-dim`}
                />
              </section>
            );
          })}
        </div>
      </section>
      <section className="theme-token-section" aria-labelledby="theme-extended-heading">
        <h2 id="theme-extended-heading">Extended colors</h2>
        <div className="theme-extended-grid">
          {extendedColors.map((color) => {
            const label = color
              .split("-")
              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
              .join(" ");
            return (
              <section className="theme-accent" aria-label={`${label} colors`} key={color}>
                <ColorSwatch
                  namespace="extended"
                  label={label}
                  background={`${color}-color`}
                  foreground={`${color}-on-color`}
                />
                <ColorSwatch
                  namespace="extended"
                  label={`On ${label}`}
                  background={`${color}-on-color`}
                  foreground={`${color}-color`}
                />
                <ColorSwatch
                  namespace="extended"
                  label={`${label} Container`}
                  background={`${color}-color-container`}
                  foreground={`${color}-on-color-container`}
                />
                <ColorSwatch
                  namespace="extended"
                  label={`On ${label} Container`}
                  background={`${color}-on-color-container`}
                  foreground={`${color}-color-container`}
                />
              </section>
            );
          })}
        </div>
      </section>
    </main>
  );
}

const meta = preview.meta({
  title: "Foundations/Theme",
  component: ThemePalette,
  parameters: {
    layout: "fullscreen",
  },
});

export const Colors = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Surface Tint", { exact: true })).toBeVisible();
    await expect(canvas.getByText("Surface Variant", { exact: true })).toBeVisible();

    const backgroundGroup = canvas.getByRole("region", { name: "Background colors" });
    const [background, onBackground] =
      backgroundGroup.querySelectorAll<HTMLElement>("[data-color-token]");
    if (!background || !onBackground) throw new Error("Missing background color swatches");
    await expect(background.dataset.colorToken).toBe("background");
    await expect(onBackground.dataset.colorToken).toBe("on-background");
    await expect(background.style.color).toBe("var(--md-sys-color-on-background)");
    await expect(onBackground.style.color).toBe("var(--md-sys-color-background)");
    await expect(background.offsetHeight).toBeGreaterThan(onBackground.offsetHeight);

    for (const accent of accents) {
      const label = accent.charAt(0).toUpperCase() + accent.slice(1);
      const group = canvas.getByRole("region", { name: `${label} fixed colors` });
      const swatches = [...group.querySelectorAll<HTMLElement>("[data-color-token]")];
      await expect(swatches.map((swatch) => swatch.dataset.colorToken)).toEqual([
        `${accent}-fixed`,
        `on-${accent}-fixed`,
        `${accent}-fixed-dim`,
        `on-${accent}-fixed-variant`,
      ]);
      const [fixed, onFixed, fixedDim, onFixedVariant] = swatches;
      if (!fixed || !onFixed || !fixedDim || !onFixedVariant) {
        throw new Error(`Missing ${label} fixed color swatches`);
      }
      await expect(fixed.offsetHeight).toBeGreaterThan(onFixed.offsetHeight);
      await expect(fixedDim.offsetHeight).toBeGreaterThan(onFixedVariant.offsetHeight);
    }
  },
});
