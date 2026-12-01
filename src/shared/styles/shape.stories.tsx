import {
  Morph,
  materialShape,
  materialShapeNames,
  morphToPath,
  polygonToPath,
  toSvgPathData,
} from "@kyralabs/m3e-shapes";
import { useId, useState, type CSSProperties } from "react";
import { expect } from "storybook/test";

import preview from "#storybook/preview";

import "./shape.stories.css";

const shapeTokens = [
  "none",
  "extra-small",
  "small",
  "medium",
  "large",
  "large-increased",
  "extra-large",
  "extra-large-increased",
  "extra-extra-large",
  "full",
] as const;

function ShapeScale() {
  return (
    <main className="shape-sheet">
      <h1 className="shape-heading">Shapes</h1>
      <section className="shape-grid" aria-label="Shape tokens">
        {shapeTokens.map((token) => {
          const style: CSSProperties = {
            "--md-sys-shape-demo": `var(--md-sys-shape-${token})`,
          };

          return (
            <article className="shape-card" key={token}>
              <div className="shape-sample" style={style} aria-hidden="true" />
              <dl className="shape-details">
                <dt>Token</dt>
                <dd>{`--md-sys-shape-${token}`}</dd>
              </dl>
            </article>
          );
        })}
      </section>
    </main>
  );
}

const materialPaths = materialShapeNames.map((name) => ({
  name,
  path: toSvgPathData(polygonToPath(materialShape(name))),
}));

const coverPath = toSvgPathData(polygonToPath(materialShape("Cookie4Sided")));

function OutlinedCover() {
  const clipId = useId();

  return (
    <svg
      className="shape-cover"
      viewBox="-0.02 -0.02 1.04 1.04"
      role="img"
      aria-label="Example album cover"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={coverPath} />
        </clipPath>
      </defs>
      <image
        href="/eskimojo.jpeg"
        width="1"
        height="1"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${clipId})`}
      />
      <path d={coverPath} fill="none" stroke="currentColor" strokeWidth="0.02" />
    </svg>
  );
}

function MaterialShapeGallery() {
  return (
    <main className="shape-sheet">
      <h1 className="shape-heading">Material shapes</h1>
      <div className="shape-grid">
        {materialPaths.map(({ name, path }) => (
          <figure className="shape-card shape-material-card" key={name}>
            <svg viewBox="0 0 1 1" aria-hidden="true" focusable="false">
              <path d={path} />
            </svg>
            <figcaption>{name}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}

const coverMorph = new Morph(materialShape("Cookie4Sided"), materialShape("Flower"));

function MorphingCover() {
  const clipId = useId();
  const sliderId = useId();
  const [progress, setProgress] = useState(0);
  const path = toSvgPathData(morphToPath(coverMorph, progress / 100));

  return (
    <div className="shape-morph">
      <svg
        className="shape-cover"
        viewBox="-0.02 -0.02 1.04 1.04"
        role="img"
        aria-label="Example album cover morphing from Cookie4Sided to Flower"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={path} />
          </clipPath>
        </defs>
        <image
          href="/eskimojo.jpeg"
          width="1"
          height="1"
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clipId})`}
        />
        <path d={path} fill="none" stroke="currentColor" strokeWidth="0.02" />
      </svg>
      <label htmlFor={sliderId}>Morph: Cookie4Sided to Flower</label>
      <input
        id={sliderId}
        type="range"
        min="0"
        max="100"
        value={progress}
        aria-valuetext={`${progress}%`}
        onChange={(event) => setProgress(event.currentTarget.valueAsNumber)}
      />
      <span aria-hidden="true">{progress}%</span>
    </div>
  );
}

const meta = preview.meta({
  title: "Foundations/Shape",
  component: ShapeScale,
  parameters: {
    layout: "fullscreen",
  },
});

export const MaterialShapes = meta.story({
  render: () => <MaterialShapeGallery />,
  parameters: { controls: { disable: true } },
});

export const ImageOutline = meta.story({
  render: () => <OutlinedCover />,
  parameters: { layout: "centered", controls: { disable: true } },
});

export const Morphing = meta.story({
  render: () => <MorphingCover />,
  parameters: { layout: "centered", controls: { disable: true } },
});

export const Tokens = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Shapes" })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "Shape tokens" })).toBeVisible();
    await expect(canvas.getByText("--md-sys-shape-extra-large", { exact: true })).toBeVisible();
    const samples = canvas
      .getByRole("region", { name: "Shape tokens" })
      .querySelectorAll<HTMLElement>(".shape-sample");
    await expect(samples).toHaveLength(shapeTokens.length);
    for (const [index, sample] of samples.entries()) {
      const token = shapeTokens[index];
      const style = getComputedStyle(sample);
      await expect(sample.style.getPropertyValue("--md-sys-shape-demo")).toBe(
        `var(--md-sys-shape-${token})`,
      );
      await expect(parseFloat(style.borderTopLeftRadius)).toBe(
        parseFloat(style.getPropertyValue(`--md-sys-shape-${token}`)),
      );
      if (CSS.supports("corner-shape", "bevel")) {
        await expect(["bevel", "superellipse(0)"]).toContain(
          style.getPropertyValue("corner-shape"),
        );
      }
    }
  },
});
