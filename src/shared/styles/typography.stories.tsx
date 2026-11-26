import { useId } from "react";
import { expect } from "storybook/test";

import preview from "../../../.storybook/preview";

import "./typography.stories.css";

type TypeCategory = "display" | "headline" | "title" | "label" | "body";
type TypeSize = "large" | "medium" | "small";

const categories: TypeCategory[] = ["display", "headline", "title", "label", "body"];
const sizes: TypeSize[] = ["large", "medium", "small"];

const sizeLabels: Record<TypeSize, string> = {
  large: "L",
  medium: "M",
  small: "S",
};

function TypographyScale({ emphasized }: { emphasized: boolean }) {
  const id = useId();
  return (
    <main className="typography-sheet">
      {categories.map((category) => (
        <section
          className="typography-column"
          key={category}
          aria-labelledby={`${id}-${category}-heading`}
        >
          <h2 id={`${id}-${category}-heading`} className="typography-category">
            {category}
          </h2>
          {sizes.map((size) => {
            const token = `${category}-${size}${emphasized ? "-emphasized" : ""}`;

            return (
              <article
                aria-label={`${category} ${sizeLabels[size]}${emphasized ? " emphasized" : ""}`}
                className="typography-sample"
                key={`${category}-${size}`}
              >
                <p
                  className="typography-example"
                  style={{
                    font: `var(--md-sys-typescale-${token})`,
                    letterSpacing: `var(--md-sys-typescale-${token}-letter-spacing)`,
                  }}
                >
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                  <span className="typography-size">{sizeLabels[size]}</span>
                </p>
              </article>
            );
          })}
        </section>
      ))}
    </main>
  );
}

const meta = preview.meta({
  title: "Foundations/Typography",
  component: TypographyScale,
  args: {
    emphasized: false,
  },
  argTypes: {
    emphasized: { control: "boolean" },
  },
  parameters: {
    layout: "fullscreen",
  },
});

export const Scale = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "display" })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "body" })).toBeVisible();
  },
});

export const EmphasizedScale = Scale.extend({
  args: {
    emphasized: true,
  },
});
