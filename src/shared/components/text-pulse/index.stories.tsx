import preview from "#storybook/preview";

import { TextPulse } from ".";
import { typeTokens } from "./constants";

import "./index.css";
import "./index.stories.css";

const meta = preview.meta({
  title: "Components/TextPulse",
  component: TextPulse,
  parameters: {
    docs: {
      description: {
        component:
          "Each half-pulse uses the slow effects spring duration and easing, keeping font weights within their intended range. Characters stagger by the short2 duration token. Reduced motion disables pulsing.",
      },
    },
  },
  argTypes: {
    token: {
      control: { type: "select" },
      options: typeTokens,
    },
  },
  args: {
    children: "Pulse Text",
    token: "display-medium",
    className: "demo-text",
  },
});

export default meta;

export const Default = meta.story();

export const Body = meta.story({
  args: {
    token: "body-large",
  },
});

export const Emoji = meta.story({
  args: {
    children: "👩🏽‍💻 Building",
  },
});

export const Once = meta.story({
  args: {
    once: true,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Each grapheme pulses once, then rests at the typography token's fallback weight. Remount the story to replay.",
      },
    },
  },
});
