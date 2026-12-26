import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, screen, waitFor } from "storybook/test";

import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import { testAccount } from "#test/common/fixtures/account";

import { AccountMenu } from ".";

const account = testAccount({
  name: "Alex Morgan",
  email: "alex@example.com",
  metadata: { avatar_color: "teal" },
});

const triggerName = { name: "Settings" };

function itemNames() {
  return screen
    .getAllByRole("menuitem")
    .map((item) => item.querySelector(".menu-item__label")?.textContent);
}

const meta = preview.meta({
  title: "Features/Account/Account menu",
  component: AccountMenu,
  args: {
    account: null,
    accountLoading: false,
    signingOut: false,
    dialogLoading: false,
    onEditProfile: fn(),
    onSignOut: fn(),
    onDeleteAccount: fn(),
  },
  argTypes: { account: { control: false } },
  decorators: [
    (Story) => {
      const [store] = useState(() => makeStore());
      return (
        <Provider store={store}>
          <Story />
        </Provider>
      );
    },
  ],
});

export const SignedOut = meta.story({
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", triggerName);
    await userEvent.click(trigger);
    await expect(screen.getByRole("menuitem", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Preferences" }));
    const done = await screen.findByRole("button", { name: "Done" });
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Preferences" })).toBeVisible());
    await userEvent.click(done);
    await waitFor(() => expect(trigger).toHaveFocus());

    // Leaves the menu open to show its items.
    await userEvent.click(trigger);
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Sign in" })).toBeVisible());
    await expect(itemNames()).toEqual(["Preferences", "Sign in"]);
  },
});

export const SignedIn = meta.story({
  args: { account },
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", triggerName);
    const choose = async (name: string) => {
      await userEvent.click(trigger);
      await userEvent.click(screen.getByRole("menuitem", { name }));
    };
    await choose("Edit profile");
    await expect(args.onEditProfile).toHaveBeenCalledOnce();
    await choose("Sign out");
    await expect(args.onSignOut).toHaveBeenCalledOnce();
    await choose("Delete account");
    await expect(args.onDeleteAccount).toHaveBeenCalledOnce();

    await userEvent.click(trigger);
    await waitFor(() =>
      expect(screen.getByRole("group", { name: "Alex Morgan alex@example.com" })).toBeVisible(),
    );
    await expect(itemNames()).toEqual([
      "Preferences",
      "Edit profile",
      "Sign out",
      "Delete account",
    ]);
  },
});

/** While the account loads, only Preferences is offered. */
export const LoadingAccount = meta.story({
  args: { accountLoading: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", triggerName));
    await waitFor(() =>
      expect(screen.getByRole("menuitem", { name: "Preferences" })).toBeVisible(),
    );
    await expect(itemNames()).toEqual(["Preferences"]);
  },
});

/** A chosen dialog that is slow to load shows its progress on the button. */
export const LoadingDialog = meta.story({
  args: { account, dialogLoading: true },
});

export const SigningOut = meta.story({
  args: { account, signingOut: true },
});
