import type { CSSProperties } from "react";

import preview from "#storybook/preview";

import "#/shared/components/color-picker/preset-colors.gen.css";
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
  "beige",
  "grey",
  "blue-grey",
] as const;
const extendedVariants = [
  { variant: "chroma-preserving", heading: "Chroma-preserving extended colours", infix: "" },
  {
    variant: "harmonised chroma-preserving",
    heading: "Harmonised chroma-preserving extended colours",
    infix: "-harmonized",
  },
  {
    variant: "harmonised styled",
    heading: "Harmonised styled extended colours",
    infix: "-harmonized-styled",
  },
] as const;
const surfaces: Array<Swatch> = [
  { label: "Surface Dim", background: "surface-dim", foreground: "on-surface" },
  { label: "Surface", background: "surface", foreground: "on-surface" },
  { label: "Surface Bright", background: "surface-bright", foreground: "on-surface" },
];
const containers: Array<Swatch> = [
  {
    label: "Surface Container Lowest",
    background: "surface-container-lowest",
    foreground: "on-surface",
  },
  { label: "Surface Container Low", background: "surface-container-low", foreground: "on-surface" },
  { label: "Surface Container", background: "surface-container", foreground: "on-surface" },
  {
    label: "Surface Container High",
    background: "surface-container-high",
    foreground: "on-surface",
  },
  {
    label: "Surface Container Highest",
    background: "surface-container-highest",
    foreground: "on-surface",
  },
];
const outlines: Array<Swatch> = [
  { label: "On Surface", background: "on-surface", foreground: "surface" },
  {
    label: "On Surface Variant",
    background: "on-surface-variant",
    foreground: "surface-container-highest",
  },
  { label: "Outline", background: "outline", foreground: "surface" },
  { label: "Outline Variant", background: "outline-variant", foreground: "on-surface" },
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
    <section className="theme-accent" aria-label={`${label} colours`}>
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

function FixedColumn({ accent }: { accent: (typeof accents)[number] }) {
  const label = accent.charAt(0).toUpperCase() + accent.slice(1);
  return (
    <section className="theme-fixed" aria-label={`${label} fixed colours`}>
      <ColorSwatch
        label={`${label} Fixed`}
        background={`${accent}-fixed`}
        foreground={`on-${accent}-fixed`}
      />
      <ColorSwatch
        label={`${label} Fixed Dim`}
        background={`${accent}-fixed-dim`}
        foreground={`on-${accent}-fixed`}
      />
      <ColorSwatch
        label={`On ${label} Fixed`}
        background={`on-${accent}-fixed`}
        foreground={`${accent}-fixed`}
      />
      <ColorSwatch
        label={`On ${label} Fixed Variant`}
        background={`on-${accent}-fixed-variant`}
        foreground={`${accent}-fixed`}
      />
    </section>
  );
}

function DimSwatch({ accent }: { accent: Accent }) {
  const label = accent.charAt(0).toUpperCase() + accent.slice(1);
  return (
    <ColorSwatch label={`${label} Dim`} background={`${accent}-dim`} foreground={`on-${accent}`} />
  );
}

/**
 * Laid out like the diagram of all colour roles in Material's guidelines, plus the dim accents,
 * which the diagram leaves out.
 */
function ThemePalette() {
  return (
    <main className="theme-palette">
      <div className="theme-roles">
        <div className="theme-accent-group">
          {accents.map((accent) => (
            <AccentColumn accent={accent} key={accent} />
          ))}
        </div>
        <AccentColumn accent="error" />
        <div className="theme-accent-group theme-fixed-group">
          {accents.map((accent) => (
            <FixedColumn accent={accent} key={accent} />
          ))}
        </div>
        <div className="theme-accent-group theme-dim-group">
          {accents.map((accent) => (
            <DimSwatch accent={accent} key={accent} />
          ))}
        </div>
        <DimSwatch accent="error" />
        <section className="theme-surface-group" aria-label="Surface colours">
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
        <section className="theme-inverse-group" aria-label="Inverse and shadow colours">
          {inverse.map((swatch) => (
            <ColorSwatch key={swatch.background} {...swatch} />
          ))}
          <div className="theme-shadow-row">
            <div className="theme-swatch theme-scrim">Scrim</div>
            <div className="theme-swatch theme-shadow">Shadow</div>
          </div>
        </section>
      </div>
      {extendedVariants.map(({ variant, heading, infix }) => (
        <section
          className="theme-token-section"
          aria-labelledby={`theme-extended-${variant.replaceAll(" ", "-")}`}
          key={variant}
          data-preset-colors={infix === "" ? "" : undefined}
        >
          <h2 id={`theme-extended-${variant.replaceAll(" ", "-")}`}>{heading}</h2>
          <div className="theme-extended-grid">
            {extendedColors.map((color) => {
              const label = color
                .split("-")
                .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                .join(" ");
              const token = `${color}${infix}`;
              return (
                <section
                  className="theme-accent"
                  aria-label={`${label} ${variant} colours`}
                  key={color}
                >
                  <ColorSwatch
                    namespace="extended"
                    label={label}
                    background={`${token}-color`}
                    foreground={`${token}-on-color`}
                  />
                  <ColorSwatch
                    namespace="extended"
                    label={`On ${label}`}
                    background={`${token}-on-color`}
                    foreground={`${token}-color`}
                  />
                  <ColorSwatch
                    namespace="extended"
                    label={`${label} Container`}
                    background={`${token}-color-container`}
                    foreground={`${token}-on-color-container`}
                  />
                  <ColorSwatch
                    namespace="extended"
                    label={`On ${label} Container`}
                    background={`${token}-on-color-container`}
                    foreground={`${token}-color-container`}
                  />
                </section>
              );
            })}
          </div>
        </section>
      ))}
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

export const Colours = meta.story({});
