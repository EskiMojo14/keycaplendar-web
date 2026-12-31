import { useState } from "react";

import { CircularProgress } from "#/shared/components/progress/circular";
import preview from "#storybook/preview";

import { LinearProgress } from ".";

const meta = preview.meta({
  title: "Components/Progress/Linear",
  component: LinearProgress,
  args: { label: "Loading content" },
  argTypes: {
    value: { control: "number" },
    max: { control: "number" },
    shape: { control: "inline-radio", options: ["flat", "wavy"] },
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Flat or wavy MD3 linear progress with a 4px track, active/track gaps, and a 4px determinate stop indicator. Omit value for indeterminate progress; supply value and optional max (default 1) for measured completion. A named native progress element exposes the current value. Values clamp to 0-max; invalid numbers throw. Wavy indicators reserve 10px of height at the default thickness. Both shapes mirror in RTL and use --md-comp-linear-progress-thickness for sizing. Reduced motion freezes the wave, slows indeterminate travel, and skips value transitions. Place it along the edge of a loading container at least 40px wide, with at least 4px padding at each end.",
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
  args: { value: 0.4, style: { "--md-comp-linear-progress-thickness": "8px" } },
});

export const RightToLeft = meta.story({
  args: { value: 0.4 },
  globals: { direction: "rtl" },
});

export const WavyIndeterminate = meta.story({ args: { shape: "wavy" } });

export const WavyDeterminate = meta.story({
  args: { shape: "wavy", value: 65, max: 100 },
});

export const WavyJustStarted = meta.story({ args: { shape: "wavy", value: 0.001 } });

export const WavyComplete = meta.story({ args: { shape: "wavy", value: 1 } });

export const WavyThick = meta.story({
  args: { shape: "wavy", value: 0.4, style: { "--md-comp-linear-progress-thickness": "8px" } },
});

export const WavyRightToLeft = meta.story({
  args: { shape: "wavy", value: 0.4 },
  globals: { direction: "rtl" },
});

function WavyProgressDemo() {
  const [percent, setPercent] = useState(40);
  const [indeterminate, setIndeterminate] = useState(false);
  const value = indeterminate ? undefined : percent / 100;

  return (
    <div style={{ display: "grid", gap: 24, maxInlineSize: 480 }}>
      <label>
        Progress: {percent}%
        <input
          type="range"
          min={0}
          max={100}
          value={percent}
          onChange={(event) => setPercent(Number(event.currentTarget.value))}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={indeterminate}
          onChange={(event) => setIndeterminate(event.currentTarget.checked)}
        />
        Unknown duration
      </label>
      <LinearProgress label="Linear progress" shape="wavy" value={value} />
      <CircularProgress label="Circular progress" shape="wavy" value={value} />
    </div>
  );
}

export const WavyInteractive = meta.story({
  render: () => <WavyProgressDemo />,
  parameters: { controls: { disable: true } },
});
