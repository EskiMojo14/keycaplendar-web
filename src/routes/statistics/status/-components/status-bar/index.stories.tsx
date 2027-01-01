import preview from "#storybook/preview";

import { StatusBar } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Features/Statistics/Status bar",
  component: StatusBar,
  argTypes: { counts: { control: "object" } },
  parameters: {
    docs: {
      description: {
        component:
          "A thin bar split into one block per keyset status, sized by its share of sets and coloured with the shared status colours. It prints no text, as it sits beside a table of the same figures; its accessible name lists every part. Use the seed colour toolbar to check the colours across palettes.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 360 }}>
        <Story />
      </div>
    ),
  ],
});

/** A realistic split, where live sets are a sliver beside the closed majority. */
export const Default = meta.story({
  args: {
    counts: [
      { status: "ic", keysets: 201 },
      { status: "future", keysets: 21 },
      { status: "ongoing", keysets: 6 },
      { status: "closed", keysets: 532 },
      { status: "canceled", keysets: 27 },
    ],
  },
});

/** Every status at an equal share, to compare the colours side by side. */
export const EvenSplit = meta.story({
  args: {
    counts: [
      { status: "ic", keysets: 1 },
      { status: "future", keysets: 1 },
      { status: "ongoing", keysets: 1 },
      { status: "closed", keysets: 1 },
      { status: "canceled", keysets: 1 },
    ],
  },
});

/** Every contrast level in both themes, where neighbouring statuses must stay distinct. */
export const ContrastLevels = meta.story({
  args: EvenSplit.input.args,
  parameters: { controls: { disable: true } },
  render: (args) => (
    <>
      {(["light", "dark"] as const).map((theme) => (
        <div key={theme} data-theme={theme}>
          {(["standard", "medium", "high"] as const).map((contrast) => (
            <div
              key={contrast}
              data-contrast={contrast}
              style={{
                padding: 16,
                color: "var(--md-sys-color-on-surface)",
                backgroundColor: "var(--md-sys-color-surface)",
              }}
            >
              <p>{`${theme}, ${contrast}`}</p>
              <StatusBar {...args} />
            </div>
          ))}
        </div>
      ))}
    </>
  ),
});

/** A status with no sets draws nothing, so one status fills the bar. */
export const SingleStatus = meta.story({
  args: {
    counts: [
      { status: "ic", keysets: 0 },
      { status: "future", keysets: 0 },
      { status: "ongoing", keysets: 12 },
      { status: "closed", keysets: 0 },
      { status: "canceled", keysets: 0 },
    ],
  },
});
