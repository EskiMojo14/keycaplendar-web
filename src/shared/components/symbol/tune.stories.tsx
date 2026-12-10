import preview from "#storybook/preview";

import { TuneSymbol } from "./tune";

const meta = preview.meta({
  title: "Components/MdSymbol/Tune",
  component: TuneSymbol,
  args: { "aria-label": "Preferences" },
  parameters: {
    layout: "centered",
    controls: { include: ["aria-label"] },
    a11y: { test: "error" },
  },
});

export const Default = meta.story({});
