import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import type { CSSProperties } from "react";

import preview from "#storybook/preview";

import "./elevation.stories.css";

const elevationLevels = [
  { level: 0, distance: 0 },
  { level: 1, distance: 1 },
  { level: 2, distance: 3 },
  { level: 3, distance: 6 },
  { level: 4, distance: 8 },
  { level: 5, distance: 12 },
] as const;
const flower = materialShape("Flower");
const flowerPath = toSvgPathData(polygonToPath(flower));

function ElevationScale() {
  return (
    <main className="elevation-sheet">
      <h1 className="elevation-heading">Elevation</h1>
      <p>Six MD3 elevation levels. These static surfaces are not interactive controls.</p>
      <section className="elevation-grid" aria-label="Elevation levels">
        {elevationLevels.map(({ level, distance }) => {
          const token = `--md-sys-elevation-shadow-level${level}`;
          const style: CSSProperties = { "--elevation-shadow": `var(${token})` };

          return (
            <article className="elevation-card" key={level}>
              <h2>Level {level}</h2>
              <div className="elevation-sample" style={style}>
                Surface
              </div>
              <p>{distance}dp</p>
              <code dir="ltr">{token}</code>
            </article>
          );
        })}
      </section>
    </main>
  );
}

function SilhouetteScale() {
  return (
    <main className="elevation-sheet">
      <h1 className="elevation-heading">Silhouette elevation</h1>
      <section className="elevation-grid" aria-label="Silhouette elevation levels">
        {elevationLevels.map(({ level, distance }) => {
          const token = `--md-sys-elevation-filter-level${level}`;
          const style: CSSProperties = { "--elevation-filter": `var(${token})` };
          return (
            <article className="elevation-card" key={level}>
              <h2>Level {level}</h2>
              <svg
                className="elevation-silhouette"
                viewBox="0 0 1 1"
                style={style}
                aria-hidden="true"
              >
                <path d={flowerPath} />
              </svg>
              <p>{distance}dp</p>
              <code dir="ltr">{token}</code>
            </article>
          );
        })}
      </section>
    </main>
  );
}

const meta = preview.meta({
  title: "Foundations/Elevation",
  component: ElevationScale,
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
  },
});

export const Levels = meta.story({});
export const Silhouettes = meta.story({ render: () => <SilhouetteScale /> });
