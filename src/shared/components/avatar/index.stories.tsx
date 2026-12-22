import { IconButton } from "#/shared/components/buttons/icon-button";
import { InputChip } from "#/shared/components/chip";
import { colourLabels } from "#/shared/components/color-picker/copy";
import { List, ListItem } from "#/shared/components/list";
import { unsafeKeys } from "#/utils";
import preview from "#storybook/preview";

import { Avatar } from ".";

const meta = preview.meta({
  title: "Components/Avatar",
  component: Avatar,
  args: { name: "Alex Morgan" },
  argTypes: {
    color: { control: "select", options: [undefined, ...unsafeKeys(colourLabels)] },
    size: { control: "select", options: ["extra-small", "small", "medium"] },
  },
  parameters: {
    docs: {
      description: {
        component:
          "A named avatar with an optional image and decorative tonal colours harmonised with the surrounding palette. When the image is missing or fails to load, it shows the first character of the name.",
      },
    },
  },
});

export const Initial = meta.story({});

export const Image = meta.story({
  args: { src: "/eskimojo.jpeg" },
});

export const FailedImage = meta.story({
  args: { src: "/missing-avatar.png" },
});

export const Colours = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, maxWidth: 480 }}>
      {unsafeKeys(colourLabels).map((color) => (
        <InputChip
          key={color}
          avatar={<Avatar name={colourLabels[color]} color={color} size="small" />}
        >
          {colourLabels[color]}
        </InputChip>
      ))}
    </div>
  ),
});

export const InContext = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: "grid", gap: 24, justifyItems: "start" }}>
      <List>
        <ListItem leading={<Avatar name="Alex Morgan" aria-hidden="true" />}>Alex Morgan</ListItem>
      </List>
      <InputChip avatar={<Avatar name="Alex Morgan" size="small" />}>Alex Morgan</InputChip>
      <IconButton
        tooltip="Alex Morgan account"
        color="standard"
        icon={<Avatar name="Alex Morgan" size="small" />}
      />
      <IconButton
        tooltip="Alex Morgan account"
        color="standard"
        size="extra-small"
        icon={<Avatar name="Alex Morgan" size="extra-small" />}
      />
    </div>
  ),
});
