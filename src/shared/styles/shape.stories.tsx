import type { CSSProperties } from "react";
import { expect } from "storybook/test";

import preview from "../../../.storybook/preview";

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
            "--shape-demo": `var(--shape-${token})`,
          };

          return (
            <article className="shape-card" key={token}>
              <div className="shape-sample" style={style} aria-hidden="true" />
              <dl className="shape-details">
                <dt>Token</dt>
                <dd>{`--shape-${token}`}</dd>
              </dl>
            </article>
          );
        })}
      </section>
    </main>
  );
}

const meta = preview.meta({
  title: "Foundations/Shape",
  component: ShapeScale,
  parameters: {
    layout: "fullscreen",
  },
});

export const Tokens = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Shapes" })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "Shape tokens" })).toBeVisible();
    await expect(canvas.getByText("--shape-extra-large", { exact: true })).toBeVisible();
    const samples = canvas
      .getByRole("region", { name: "Shape tokens" })
      .querySelectorAll<HTMLElement>(".shape-sample");
    await expect(samples).toHaveLength(shapeTokens.length);
    for (const [index, sample] of samples.entries()) {
      const token = shapeTokens[index];
      const style = getComputedStyle(sample);
      await expect(sample.style.getPropertyValue("--shape-demo")).toBe(`var(--shape-${token})`);
      await expect(parseFloat(style.borderTopLeftRadius)).toBe(
        parseFloat(style.getPropertyValue(`--shape-${token}`)),
      );
      if (CSS.supports("corner-shape", "bevel")) {
        await expect(["bevel", "superellipse(0)"]).toContain(
          style.getPropertyValue("corner-shape"),
        );
      }
    }
  },
});
