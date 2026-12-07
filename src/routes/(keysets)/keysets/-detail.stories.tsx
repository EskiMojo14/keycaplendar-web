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
  },
});

export const WithoutSeedColour = meta.story({
  args: { keyset: { ...wsMizu, seed_color: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "WS Mizu", level: 2 })).toBeVisible();
  },
});
