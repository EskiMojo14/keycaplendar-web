import { expect, fn } from "storybook/test";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { SearchBar } from ".";

const meta = preview.meta({
  title: "Components/Search/Search bar",
  component: SearchBar,
  args: { label: "Search keycap sets", onChange: fn() },
  argTypes: { trailing: { control: false } },
  decorators: [
    (Story) => (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "calc(100vh - 2rem)",
          width: "100%",
        }}
      >
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: "padded",
    controls: { include: ["label", "placeholder", "disabled", "readOnly", "loading", "trailing"] },
  },
});

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.type(input, "Peach");
    await expect(input).toHaveValue("Peach");
    await expect(args.onChange).toHaveBeenCalled();
  },
});

export const Populated = meta.story({
  args: { defaultValue: "Peach" },
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.click(canvas.getByRole("button", { name: "Clear search" }));
    await expect(input).toHaveValue("");
    await expect(input).toHaveFocus();
    await expect(args.onChange).toHaveBeenCalledOnce();
    await expect(canvas.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
  },
});
export const Disabled = meta.story({ args: { disabled: true, defaultValue: "Peach" } });
export const ReadOnly = meta.story({ args: { readOnly: true, defaultValue: "Peach" } });
export const Loading = meta.story({
  args: { loading: true, defaultValue: "Peach" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("progressbar", { name: "Searching…" })).toBeInTheDocument();
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.click(input);
    await expect(input).toHaveFocus();
  },
});
export const RaisedAppBarColour = meta.story({
  render: (args) => (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        width: "100%",
        padding: "24px 16px",
        backgroundColor: "var(--md-sys-color-surface-container)",
      }}
    >
      <SearchBar {...args} />
    </div>
  ),
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.type(input, "Peach");
    await expect(input).toHaveValue("Peach");
    await expect(args.onChange).toHaveBeenCalled();
  },
});

const onOptions = fn();

export const WithTrailingAction = meta.story({
  args: {
    trailing: (
      <IconButton
        color="standard"
        aria-label="Search options"
        icon={<MdSymbol>tune</MdSymbol>}
        onClick={onOptions}
      />
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Search options" }));
    await expect(onOptions).toHaveBeenCalled();
  },
});
