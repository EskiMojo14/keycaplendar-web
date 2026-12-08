import { expect } from "storybook/test";

import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetDetail } from "./-detail";

import "./-detail.css";

const meta = preview.meta({
  title: "Features/Keysets/Detail",
  component: KeysetDetail,
  args: { keyset: { ...katLich, thumbnail: katLichThumbnail } },
});

export const WithSeedColour = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 1 })).toBeVisible();
    await expect(canvas.getByText("eskimojo")).toBeVisible();
    await expect(canvas.getByText("7 Jan until 31 Jan 2020")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible();
  },
});

export const Phone = meta.story({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const ImpreciseLaunchPeriod = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      gb_launch: "2026-07-01",
      gb_launch_precision: "quarter",
      gb_end: null,
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("From Q3 2026")).toBeVisible();
  },
});

export const WithoutPeriod = meta.story({
  args: {
    keyset: { ...katLich, thumbnail: katLichThumbnail, gb_launch: null, gb_end: null },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("7 Jan until 31 Jan 2020")).not.toBeInTheDocument();
  },
});

export const MultipleDesigners = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      designers: ["Example designer", "Collaborator"],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Example designer and Collaborator")).toBeVisible();
  },
});

export const WithoutDesigners = meta.story({
  args: { keyset: { ...katLich, thumbnail: katLichThumbnail, designers: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 1 })).toBeVisible();
    await expect(canvas.queryByText("eskimojo")).not.toBeInTheDocument();
  },
});

export const LongNames = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      colorway: "Lich with international, novelty and alternative modifier kits",
      designers: ["Example designer", "A designer with a longer name"],
    },
  },
});

export const WithoutSeedColour = meta.story({
  args: { keyset: { ...wsMizu, thumbnail: wsMizuThumbnail, seed_color: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "WS Mizu", level: 1 })).toBeVisible();
  },
});

export const WithoutThumbnail = meta.story({
  args: { keyset: { ...katLich, thumbnail: "" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "KAT Lich: image unavailable" })).toBeVisible();
  },
});

export const ImageUnavailable = meta.story({
  args: { keyset: { ...katLich, thumbnail: "data:image/png;base64,invalid" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("img", { name: "KAT Lich: image unavailable" }),
    ).resolves.toBeVisible();
  },
});
