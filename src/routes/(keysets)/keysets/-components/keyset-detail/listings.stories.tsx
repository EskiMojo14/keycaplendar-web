import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { KeysetListings } from "./listings";

import "./index.css";

const meta = preview.meta({
  title: "Features/Keyset/Detail/Listings",
  component: KeysetListings,
  args: {
    listings: [
      {
        listing_id: 1,
        vendor_name: "Divinikey",
        regions: ["America"],
        url: "https://divinikey.com/products/swg-space-cadet-keycaps",
        kit_prices: [{ id: 1, name: "Classic Base", amount: 65, currency: "USD" }],
      },
    ],
    kitPrices: [{ id: 2, listing_id: null, name: "Community Kit", amount: 70, currency: "USD" }],
  },
});

export const WithUnlistedKitPrices = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Vendors", level: 2 })).toBeVisible();
    await expect(
      canvas.getByRole("heading", { name: "Kit prices without a listing", level: 3 }),
    ).toBeVisible();
    await expect(canvas.getByText("Community Kit", { exact: true })).toBeVisible();
    await expect(canvas.getByText("US$70.00", { exact: true })).toBeVisible();
  },
});
