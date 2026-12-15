import { useState } from "react";
import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { Toolbar, type ToolbarProps } from ".";

import "./stories.css";

function ToolbarDemo(props: ToolbarProps) {
  const [selected, setSelected] = useState(false);
  return (
    <div className={props.variant === "docked" ? "toolbar-story-docked" : undefined}>
      <Toolbar {...props}>
        <IconButton tooltip="Select" color="standard" icon={<MdSymbol>check_box</MdSymbol>} />
        <IconButton
          tooltip="Draw"
          color="tonal"
          icon={<MdSymbol>brush</MdSymbol>}
          shape="square"
          selected={selected}
          onClick={() => setSelected(!selected)}
        />
        <IconButton tooltip="Record" color="standard" icon={<MdSymbol>mic</MdSymbol>} />
        <IconButton tooltip="Add image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
      </Toolbar>
    </div>
  );
}

const meta = preview.meta({
  title: "Components/Toolbar",
  component: Toolbar,
  args: { "aria-label": "Editing actions" },
  parameters: { controls: { include: ["variant", "color", "orientation", "alignment"] } },
  render: (args) => <ToolbarDemo {...args} />,
});

export const Floating = meta.story({
  play: async ({ canvas, userEvent }) => {
    const draw = canvas.getByRole("button", { name: "Draw" });
    await userEvent.click(draw);
    await expect(draw).toHaveAttribute("aria-pressed", "true");
  },
});

export const FloatingVibrant = meta.story({ args: { color: "vibrant" } });
export const RoundButtons = meta.story({
  args: { variant: "floating", color: "vibrant" },
  render: (args) => (
    <Toolbar {...args}>
      <IconButton
        tooltip="Draw"
        color="tonal"
        shape="square"
        selected={false}
        icon={<MdSymbol>brush</MdSymbol>}
      />
      <IconButton
        tooltip="Record"
        color="tonal"
        shape="round"
        width="wide"
        selected
        icon={<MdSymbol>mic</MdSymbol>}
      />
      <Button color="tonal" selected={false}>
        Unselected
      </Button>
      <Button color="tonal" selected>
        Selected
      </Button>
    </Toolbar>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Draw" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("button", { name: "Record" })).toHaveFocus();
  },
});
export const Vertical = meta.story({ args: { orientation: "vertical" } });
export const VerticalVibrant = meta.story({ args: { orientation: "vertical", color: "vibrant" } });
export const Docked = meta.story({
  args: { variant: "docked" },
  parameters: { layout: "fullscreen" },
});
export const DockedVibrant = meta.story({
  args: { variant: "docked", color: "vibrant" },
  parameters: { layout: "fullscreen" },
});

export const WithFab = meta.story({
  args: {
    fab: (
      <Fab
        tooltip="Create"
        color="secondary-container"
        icon={<MdSymbol>add</MdSymbol>}
        onClick={fn()}
      />
    ),
  },
});

export const VerticalWithFab = meta.story({
  args: {
    orientation: "vertical",
    color: "vibrant",
    fab: (
      <Fab
        tooltip="Create"
        color="tertiary-container"
        icon={<MdSymbol>add</MdSymbol>}
        onClick={fn()}
      />
    ),
  },
});

export const Constrained = meta.story({
  render: (args) => (
    <div className="toolbar-story-constrained">
      <ToolbarDemo {...args} />
    </div>
  ),
});

export const DisabledAction = meta.story({
  render: (args) => (
    <Toolbar {...args}>
      <IconButton tooltip="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
      <IconButton tooltip="Record" color="standard" icon={<MdSymbol>mic</MdSymbol>} aria-disabled />
      <IconButton tooltip="Add image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
    </Toolbar>
  ),
});

export const DisabledActionsVibrant = meta.story({
  args: { color: "vibrant" },
  render: (args) => (
    <Toolbar {...args}>
      <IconButton tooltip="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
      <IconButton tooltip="Record" color="standard" icon={<MdSymbol>mic</MdSymbol>} aria-disabled />
      <IconButton tooltip="Add image" color="tonal" icon={<MdSymbol>image</MdSymbol>} disabled />
      <Button color="filled" disabled>
        Save
      </Button>
      <Button color="outlined" disabled>
        Cancel
      </Button>
    </Toolbar>
  ),
});
