import { useState, type ComponentProps, type CSSProperties } from "react";
import { expect } from "storybook/test";

import { WillEmphasize } from "#/shared/components/will-emphasize";
import preview from "#storybook/preview";

const meta = preview.meta({
  title: "Components/WillEmphasize",
  component: WillEmphasize,
  parameters: {
    docs: {
      description: {
        component:
          "Wrap every label that switches between regular and emphasized typography. Reserves both text widths and transitions visible font weight and letter spacing, respecting reduced motion. Consumers own selection and supply --unselected-font, --unselected-font-letter-spacing, --selected-font and --selected-font-letter-spacing.",
      },
    },
  },
});

type WillEmphasizeStyle = CSSProperties & {
  "--unselected-font": string;
  "--unselected-font-letter-spacing": string;
  "--selected-font": string;
  "--selected-font-letter-spacing": string;
};

const regularFontStyle: WillEmphasizeStyle = {
  "--unselected-font": "var(--md-sys-typescale-label-large)",
  "--unselected-font-letter-spacing": "var(--md-sys-typescale-label-large-letter-spacing)",
  "--selected-font": "var(--md-sys-typescale-emphasized-label-large)",
  "--selected-font-letter-spacing": "var(--md-sys-typescale-emphasized-label-large-letter-spacing)",
  font: "var(--unselected-font)",
  letterSpacing: "var(--unselected-font-letter-spacing)",
};

const selectedFontStyle: WillEmphasizeStyle = {
  "--unselected-font": "var(--md-sys-typescale-label-large)",
  "--unselected-font-letter-spacing": "var(--md-sys-typescale-label-large-letter-spacing)",
  "--selected-font": "var(--md-sys-typescale-emphasized-label-large)",
  "--selected-font-letter-spacing": "var(--md-sys-typescale-emphasized-label-large-letter-spacing)",
  font: "var(--selected-font)",
  letterSpacing: "var(--selected-font-letter-spacing)",
};

export const Regular = meta.story({
  args: { children: "Calendar" },
  render: ({ children }) => <WillEmphasize style={regularFontStyle}>{children}</WillEmphasize>,
});

export const Emphasized = meta.story({
  args: { children: "Calendar" },
  render: ({ children }) => <WillEmphasize style={selectedFontStyle}>{children}</WillEmphasize>,
});

type TransitionDemoProps = Pick<ComponentProps<typeof WillEmphasize>, "children">;

function TransitionDemo({ children }: TransitionDemoProps) {
  const [selected, setSelected] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => setSelected(!selected)}
      style={selected ? selectedFontStyle : regularFontStyle}
    >
      <WillEmphasize>{children}</WillEmphasize>
    </button>
  );
}

export const Transition = meta.story({
  args: { children: "Calendar" },
  render: ({ children }) => <TransitionDemo>{children}</TransitionDemo>,
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Calendar" });
    const { width, height } = button.getBoundingClientRect();
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toHaveAccessibleName("Calendar");
    const animations = button.getAnimations({ subtree: true });
    await Promise.allSettled(animations.map((animation) => animation.finished));
    const finalBounds = button.getBoundingClientRect();
    await expect(finalBounds.width).toBe(width);
    await expect(finalBounds.height).toBe(height);
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "false");
  },
});
