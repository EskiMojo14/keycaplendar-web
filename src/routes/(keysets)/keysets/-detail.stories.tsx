import { expect } from "storybook/test";

import preview from "#storybook/preview";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";

import { KeysetDetail } from "./-detail";

import "./-detail.css";

const meta = preview.meta({
  title: "Features/Keysets/Detail",
  component: KeysetDetail,
  args: { keyset: katLich },
});

export const WithSeedColour = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 2 })).toBeVisible();
    await expect(canvas.getByText("eskimojo")).toBeVisible();
  },
});

export const MultipleDesigners = meta.story({
  args: { keyset: { ...katLich, designers: ["Example designer", "Collaborator"] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Example designer and Collaborator")).toBeVisible();
  },
});

export const WithoutDesigners = meta.story({
  args: { keyset: { ...katLich, designers: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 2 })).toBeVisible();
    await expect(canvas.queryByText("eskimojo")).not.toBeInTheDocument();
  },
});

export const LongNames = meta.story({
  args: {
    keyset: {
      ...katLich,
      colorway: "Lich with international, novelty and alternative modifier kits",
      designers: ["Example designer", "A designer with a longer name"],
    },
  },
});

export const WithoutSeedColour = meta.story({
  args: { keyset: { ...wsMizu, seed_color: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "WS Mizu", level: 2 })).toBeVisible();
  },
});
