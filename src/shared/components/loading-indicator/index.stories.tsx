import preview from "#storybook/preview";

import { LoadingIndicator } from ".";

const meta = preview.meta({
  title: "Components/Loading indicator",
  component: LoadingIndicator,
  args: { label: "Loading content", contained: false },
  argTypes: {
    contained: { control: "boolean" },
  },
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "MD3 Expressive loading for short, indeterminate waits (200ms–5s), distinct from circular progress. Seven official Material shapes morph on the default spatial spring, turn by a quarter turn, and rotate continuously. The contained variant uses primary-container/on-primary-container and proportional padding for corner clearance; the default uses primary. Size defaults to 48px; --md-comp-loading-indicator-size scales the shape proportionally (MD3 recommends 24–240px). A named native progress element carries semantics. Reduced motion removes morphing and quarter turns, retaining only a slow rotation. The contained background uses the project's full-shape token with squircle corners where supported.",
      },
    },
  },
});

export const Default = meta.story({});

export const Contained = meta.story({ args: { contained: true } });

export const Small = meta.story({
  args: { style: { "--md-comp-loading-indicator-size": "24px" } },
});

export const Large = meta.story({
  args: { style: { "--md-comp-loading-indicator-size": "240px" } },
});
