import { expect, fn } from "storybook/test";

import { lazyModule } from "#/shared/lib/loading/lazy-module";
import preview from "#storybook/preview";

import { LazyContent } from ".";

const meta = preview.meta({
  title: "Components/Lazy content",
  component: LazyContent<string>,
  args: { module: lazyModule(async () => "Loaded controls"), children: (text) => <p>{text}</p> },
  parameters: { controls: { disable: true } },
});

export const Loaded = meta.story({
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Loaded controls")).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { module: lazyModule(() => Promise.withResolvers<string>().promise) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar", { name: "Loading" })).toBeVisible();
  },
});

const importControls = fn<() => Promise<string>>();

export const Failed = meta.story({
  args: { module: lazyModule(importControls) },
  beforeEach: () => {
    importControls.mockRejectedValue(new Error("The file was replaced"));
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "Could not load these controls.",
    );
    await expect(canvas.getByRole("button", { name: "Reload page" })).toBeVisible();
  },
});

const importOnRetry = fn<() => Promise<string>>();

export const RetriedAfterFailure = meta.story({
  args: { module: lazyModule(importOnRetry) },
  beforeEach: () => {
    importOnRetry
      .mockRejectedValueOnce(new Error("The file was replaced"))
      .mockResolvedValue("Loaded controls");
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Retry" }));
    await expect(await canvas.findByText("Loaded controls")).toBeVisible();
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
});
