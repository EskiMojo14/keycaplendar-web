import preview from "#storybook/preview";

import { CircularProgress } from "./index";

const meta = preview.meta({
  title: "Components/Progress/Circular",
  component: CircularProgress,
  args: { label: "Loading content" },
  argTypes: {
    value: { control: "number" },
    max: { control: "number" },
    track: { control: "boolean" },
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Flat MD3 circular progress with primary active strokes, a secondary-container track, and a gap. Omit value for indeterminate progress; otherwise value/max determines completion (max defaults to 1). Values clamp to the native progress range; invalid numbers throw. A named native progress element carries semantics; decorative SVG follows the project's beveled corners where supported and uses round ends elsewhere. Default size is 40px; set --circular-progress-size for other sizes. Reduced motion keeps a slow, fixed-length rotation and skips value transitions. Button loading centers a trackless indicator in the button's label color and icon-token size.",
      },
    },
  },
});

export const Indeterminate = meta.story({});

export const Determinate = meta.story({ args: { value: 65, max: 100 } });

export const Empty = meta.story({ args: { value: 0 } });

export const JustStarted = meta.story({ args: { value: 0.001 } });

export const Complete = meta.story({ args: { value: 1 } });

export const NoTrack = meta.story({ args: { track: false } });

export const Large = meta.story({
  args: { style: { "--circular-progress-size": "96px" } },
});
