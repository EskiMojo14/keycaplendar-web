import { useState, type PropsWithChildren } from "react";
import { Provider } from "react-redux";
import { expect, fn } from "storybook/test";

import { SnackbarHost } from "#/shared/components/snackbar";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import { mockShareSupport } from "#test/common/share-support";

import { ShareButton } from ".";

function ShareStoryProvider({ children }: PropsWithChildren) {
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      {children}
      <SnackbarHost />
    </Provider>
  );
}

const meta = preview.meta({
  title: "Components/ShareButton",
  component: ShareButton,
  args: { url: "https://example.com/catalogue/lich", color: "standard" },
  parameters: {
    controls: { include: ["url", "color", "shape", "size", "width", "disabled", "tooltipAsLabel"] },
  },
  argTypes: { url: { control: "text" } },
  decorators: [
    (Story) => (
      <ShareStoryProvider>
        <Story />
      </ShareStoryProvider>
    ),
  ],
});

export const CopyLink = meta.story({
  beforeEach() {
    const cleanup = mockShareSupport(undefined, undefined);
    return () => cleanup.dispose();
  },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Copy link to clipboard" });
    await expect(button).toBeVisible();
    await userEvent.tab();
    await expect(button).toHaveFocus();
  },
});

const share = fn(async (_data: ShareData) => {});

export const NativeShare = meta.story({
  beforeEach() {
    const cleanup = mockShareSupport(share, () => true);
    return () => cleanup.dispose();
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Share this link" }));
    await expect(share).toHaveBeenCalledWith({ url: args.url });
  },
});

export const TooltipAsLabel = CopyLink.extend({
  args: { tooltipAsLabel: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /^Copy link$/ })).toBeVisible();
  },
});
