import preview from "#storybook/preview";

import { CircularProgress } from ".";

const meta = preview.meta({
  title: "Components/Progress/Circular",
  component: CircularProgress,
  args: { label: "Loading content" },
  argTypes: {
    value: { control: "number" },
    max: { control: "number" },
    track: { control: "boolean" },
    shape: { control: "inline-radio", options: ["flat", "wavy"] },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Flat or wavy MD3 circular progress with primary active strokes, a secondary-container track, and a gap. Omit value for indeterminate progress; otherwise value/max determines completion (max defaults to 1). Values clamp to the native progress range; invalid numbers throw. A named native progress element carries semantics; decorative SVG uses rounded stroke ends. The default size is 40px flat or 48px wavy; set --md-comp-circular-progress-size for other sizes. Wavy indicators also accept --md-comp-circular-progress-thickness. Reduced motion freezes the wave, keeps a slow, fixed-length indeterminate rotation, and skips value transitions. Button loading uses a trackless indicator, flat by default.",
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
  args: { style: { "--md-comp-circular-progress-size": "96px" } },
});

export const WavyIndeterminate = meta.story({ args: { shape: "wavy" } });

export const WavyDeterminate = meta.story({
  args: { shape: "wavy", value: 65, max: 100 },
});

export const WavyJustStarted = meta.story({ args: { shape: "wavy", value: 0.001 } });

export const WavyComplete = meta.story({ args: { shape: "wavy", value: 1 } });

export const WavyNoTrack = meta.story({ args: { shape: "wavy", track: false } });

export const WavyLarge = meta.story({
  args: { shape: "wavy", value: 0.65, style: { "--md-comp-circular-progress-size": "96px" } },
});

export const WavyThick = meta.story({
  args: {
    shape: "wavy",
    value: 0.65,
    style: {
      "--md-comp-circular-progress-size": "52px",
      "--md-comp-circular-progress-thickness": "8px",
    },
  },
});
