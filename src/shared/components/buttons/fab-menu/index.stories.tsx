import { expect, fn, waitFor } from "storybook/test";

import { MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { FabMenu, FabMenuItem } from ".";

const createDocument = fn();
const createFolder = fn();
const actions = (
  <>
    <MenuItem icon={<MdSymbol>description</MdSymbol>} onClick={createDocument}>
      Document
    </MenuItem>
    <MenuItem icon={<MdSymbol>folder</MdSymbol>} onClick={createFolder}>
      Folder
    </MenuItem>
  </>
);
const mobileActions = (
  <>
    <FabMenuItem icon={<MdSymbol>description</MdSymbol>} onClick={createDocument}>
      Document
    </FabMenuItem>
    <FabMenuItem icon={<MdSymbol>folder</MdSymbol>} onClick={createFolder}>
      Folder
    </FabMenuItem>
  </>
);

const meta = preview.meta({
  title: "Components/Buttons/FAB menu",
  component: FabMenu,
  args: {
    "aria-label": "Create",
    icon: <MdSymbol>add</MdSymbol>,
    mobileMenu: mobileActions,
    webMenu: actions,
  },
  argTypes: {
    color: { control: "select", options: ["primary", "secondary", "tertiary"] },
    size: { control: "select", options: ["baseline", "medium", "large"] },
    menuColor: { control: "select", options: ["standard", "vibrant"] },
    menuAlign: { control: "select", options: ["start", "end"] },
    icon: { control: false },
    mobileMenu: { control: false },
    webMenu: { control: false },
  },
  parameters: {
    layout: "centered",
    controls: { include: ["color", "size", "menuColor", "menuAlign", "disabled"] },
  },
});

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await userEvent.click(canvas.getByRole("menuitem", { name: "Document" }));
    await expect(createDocument).toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: "Create" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  },
});

export const Tablet = meta.story({
  globals: { viewport: { value: "tablet", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Document" })).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Folder" })).toBeVisible());
  },
});

export const Secondary = Default.extend({ args: { color: "secondary", size: "medium" } });
export const Tertiary = Default.extend({ args: { color: "tertiary", size: "large" } });
export const SixActions = Default.extend({
  args: {
    size: "large",
    mobileMenu: (
      <>
        {mobileActions}
        <FabMenuItem icon={<MdSymbol>image</MdSymbol>}>Image</FabMenuItem>
        <FabMenuItem icon={<MdSymbol>music_note</MdSymbol>}>Audio</FabMenuItem>
        <FabMenuItem icon={<MdSymbol>movie</MdSymbol>}>Video</FabMenuItem>
        <FabMenuItem icon={<MdSymbol>link</MdSymbol>}>Link</FabMenuItem>
      </>
    ),
    webMenu: (
      <>
        {actions}
        <MenuItem icon={<MdSymbol>image</MdSymbol>}>Image</MenuItem>
        <MenuItem icon={<MdSymbol>music_note</MdSymbol>}>Audio</MenuItem>
        <MenuItem icon={<MdSymbol>movie</MdSymbol>}>Video</MenuItem>
        <MenuItem icon={<MdSymbol>link</MdSymbol>}>Link</MenuItem>
      </>
    ),
  },
});
export const Disabled = meta.story({ args: { disabled: true } });
