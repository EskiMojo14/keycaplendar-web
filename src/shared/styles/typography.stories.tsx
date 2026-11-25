import preview from "../../../.storybook/preview";

import "./typography.css";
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
  return (
    <main className="typography-sheet">
      {categories.map((category) => (
        <div className="typography-column" key={category}>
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
                    font: `var(--typescale-${token})`,
                    letterSpacing: `var(--typescale-${token}-letter-spacing)`,
                  }}
                >
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                  <span className="typography-size">{sizeLabels[size]}</span>
                </p>
              </article>
            );
          })}
        </div>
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
  args: {
    emphasized: true,
  },
});
