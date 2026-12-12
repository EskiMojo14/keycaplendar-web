import { useState } from "react";
import { expect } from "storybook/test";

import { List } from "#/shared/components/list";
import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetListItem } from ".";
import type { KeysetListItemProps } from ".";

const fixtures = {
  katLich: { ...katLich, thumbnail: katLichThumbnail },
  wsMizu: { ...wsMizu, thumbnail: wsMizuThumbnail },
};

interface StoryArgs {
  fixture: keyof typeof fixtures;
  signedIn: boolean;
  initiallyFavourite: boolean;
  busy: boolean;
  keysetOverrides?: Partial<KeysetListItemProps["keyset"]>;
}

function ListItemStory({
  fixture,
  signedIn,
  initiallyFavourite,
  busy,
  keysetOverrides,
}: StoryArgs) {
  const [selected, setSelected] = useState(initiallyFavourite);
  const keyset = { ...fixtures[fixture], ...keysetOverrides };
  const favourite = signedIn
    ? { selected, busy, onToggle: () => setSelected((previous) => !previous) }
    : undefined;

  return (
    <List aria-label="Keycap sets" style={{ inlineSize: "min(600px, calc(100vw - 32px))" }}>
      <KeysetListItem keyset={keyset} favourite={favourite} />
    </List>
  );
}

const meta = preview.meta({
  title: "Features/Keyset/List item",
  component: ListItemStory,
  args: {
    fixture: "katLich",
    signedIn: false,
    initiallyFavourite: false,
    busy: false,
  },
  argTypes: {
    fixture: { control: "select", options: ["katLich", "wsMizu"] },
    keysetOverrides: { table: { disable: true } },
  },
  parameters: { a11y: { test: "error" } },
});

export const SignedOut = meta.story({
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "KAT Lich" });
    await expect(link).toHaveAttribute("href", `/keysets/${katLich.id}/KAT%20Lich`);
    await expect(canvas.getByText("eskimojo")).toBeVisible();
    await expect(canvas.getByText("7 Jan until 31 Jan 2020")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Favourite KAT Lich" }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole("link", { name: /Open page for KAT Lich/ }),
    ).not.toBeInTheDocument();
  },
});

export const SignedIn = meta.story({
  args: { signedIn: true },
  play: async ({ canvas, userEvent }) => {
    const favourite = canvas.getByRole("button", { name: "Favourite KAT Lich" });
    await expect(favourite).toHaveAttribute("aria-pressed", "false");
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: /^KAT Lich$/ })).toHaveFocus();
    await userEvent.tab();
    await expect(favourite).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(favourite).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(favourite);
    await expect(favourite).toHaveAttribute("aria-pressed", "false");
  },
});

export const Favourite = meta.story({ args: { signedIn: true, initiallyFavourite: true } });
export const SavingFavourite = meta.story({
  args: { signedIn: true, busy: true },
  play: async ({ canvas, userEvent }) => {
    const favourite = canvas.getByRole("button", { name: "Favourite KAT Lich" });
    await expect(favourite).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(favourite);
    await expect(favourite).toHaveAttribute("aria-pressed", "false");
  },
});
export const Mizu = meta.story({ args: { fixture: "wsMizu" } });
export const Revision = meta.story({
  args: {
    signedIn: true,
    keysetOverrides: { profile: "SA", colorway: "Pulse", revision: "MK II" },
  },
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "SA Pulse MK II" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", `/keysets/${katLich.id}/SA%20Pulse%20MK%20II`);
    await expect(canvas.getByRole("button", { name: "Favourite SA Pulse MK II" })).toBeVisible();
  },
});
export const WithoutSeedColour = meta.story({
  args: { keysetOverrides: { seed_color: null, keyset_colors: [] } },
});
export const ImageUnavailable = meta.story({
  args: { keysetOverrides: { thumbnail: "" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "KAT Lich: image unavailable" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toBeVisible();
  },
});
export const LongName = meta.story({
  args: {
    signedIn: true,
    keysetOverrides: {
      colorway: "Lich with international, novelty and alternative modifier kits",
      designers: ["Example designer", "Collaborator"],
    },
  },
});
