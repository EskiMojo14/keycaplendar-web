import preview from "#storybook/preview";

import { LinearProgress } from "./index";

const meta = preview.meta({
  title: "Components/Progress/Linear",
  component: LinearProgress,
  args: { label: "Loading content" },
  argTypes: {
    value: { control: "number" },
    max: { control: "number" },
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Flat MD3 linear progress with a 4px track, active/track gaps, and a 4px determinate stop indicator. Omit value for indeterminate progress; supply value and optional max (default 1) for measured completion. A named native progress element exposes the current value. Values clamp to 0-max; invalid numbers throw. Uses logical positioning for RTL and --linear-progress-thickness for sizing. Reduced motion slows the loading loop and skips value transitions. Place it along the edge of a loading container at least 40px wide, with at least 4px padding at each end.",
      },
    },
  },
});

export const Indeterminate = meta.story({});

export const Determinate = meta.story({ args: { value: 65, max: 100 } });

export const Empty = meta.story({ args: { value: 0 } });

export const JustStarted = meta.story({ args: { value: 0.001 } });

export const Complete = meta.story({ args: { value: 1 } });

export const Thick = meta.story({
  args: { value: 0.4, style: { "--linear-progress-thickness": "8px" } },
});

export const RightToLeft = meta.story({
  args: { value: 0.4 },
  globals: { direction: "rtl" },
});
