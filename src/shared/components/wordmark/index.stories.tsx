import { expect } from "storybook/test";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import preview from "#storybook/preview";

import { Wordmark } from ".";

const meta = preview.meta({
  title: "Components/Wordmark",
  component: Wordmark,
});

export const Default = meta.story({});

export const DetailAppBar = meta.story({
  parameters: { layout: "fullscreen" },
  render: () => (
    <TopAppBar
      title={<Wordmark />}
      navigation={
        <IconButton aria-label="Go back" color="standard" icon={<MdSymbol>arrow_back</MdSymbol>} />
      }
      actions={
        <>
          <IconButton
            aria-label="Preferences"
            color="standard"
            icon={<MdSymbol>settings</MdSymbol>}
          />
          <IconButton
            aria-label="Account"
            color="standard"
            icon={<MdSymbol>account_circle</MdSymbol>}
          />
        </>
      }
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("heading", { name: "KeycapLendar" })).toBeVisible();
    const back = canvas.getByRole("button", { name: "Go back" });
    await userEvent.click(back);
    await expect(back).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Preferences" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Account" })).toBeVisible();
  },
});

export const NarrowAppBar = DetailAppBar.extend({
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 280, maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("heading", { name: "KeycapLendar" })).toBeVisible();
    await expect(canvas.getByRole("img", { name: "KeycapLendar" })).toBeVisible();
    await expect(canvas.getByText("KeycapLendar", { exact: true })).not.toBeVisible();
    const back = canvas.getByRole("button", { name: "Go back" });
    await userEvent.click(back);
    await expect(back).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Preferences" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Account" })).toBeVisible();
  },
});
