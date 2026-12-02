import { useId } from "react";

import preview from "#storybook/preview";

import "./typography.stories.css";

type TypeCategory = "display" | "headline" | "title" | "label" | "body";
type TypeSize = "large" | "medium" | "small";

const categories: Array<TypeCategory> = ["display", "headline", "title", "label", "body"];
const sizes: Array<TypeSize> = ["large", "medium", "small"];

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
            const token = `${emphasized ? "emphasized-" : ""}${category}-${size}`;

            return (
              <article
                aria-label={`${category} ${sizeLabels[size]}${emphasized ? " emphasised" : ""}`}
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

export const Scale = meta.story({});

export const EmphasizedScale = Scale.extend({
  name: "Emphasised Scale",
  args: {
    emphasized: true,
  },
});
