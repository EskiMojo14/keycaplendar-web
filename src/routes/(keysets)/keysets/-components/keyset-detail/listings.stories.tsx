import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { KeysetListings } from "./listings";

import "./index.css";

const meta = preview.meta({
  title: "Features/Keyset/Detail/Listings",
  component: KeysetListings,
  args: {
    groupBuyEnd: "2026-11-12",
    listings: [
      {
        listing_id: 1,
        vendor_name: "Divinikey",
        regions: ["America"],
        url: "https://divinikey.com/products/swg-space-cadet-keycaps",
        gb_end: "2026-11-15",
        eta: null,
        eta_precision: null,
        ship_date: null,
        ship_date_precision: null,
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

export const VendorEndDates = meta.story({
  args: {
    listings: [
      {
        listing_id: 1,
        vendor_name: "Divinikey",
        regions: ["America"],
        url: "https://divinikey.com/products/swg-space-cadet-keycaps",
        gb_end: "2026-11-15",
        eta: null,
        eta_precision: null,
        ship_date: "2026-10-01",
        ship_date_precision: "month",
        kit_prices: [{ id: 1, name: "Classic Base", amount: 65, currency: "USD" }],
      },
      {
        listing_id: 2,
        vendor_name: "Oblotzky Industries",
        regions: ["Europe"],
        url: "https://oblotzky.industries/products/swg-cadet",
        gb_end: "2026-11-20",
        eta: null,
        eta_precision: null,
        ship_date: null,
        ship_date_precision: null,
        kit_prices: [],
      },
      {
        listing_id: 3,
        vendor_name: "Alpha Caps",
        regions: null,
        url: null,
        gb_end: "2026-11-25",
        eta: null,
        eta_precision: null,
        ship_date: null,
        ship_date_precision: null,
        kit_prices: [],
      },
      {
        listing_id: 4,
        vendor_name: "KeyBay",
        regions: ["Canada"],
        url: null,
        gb_end: "2026-11-12",
        eta: null,
        eta_precision: null,
        ship_date: null,
        ship_date_precision: null,
        kit_prices: [],
      },
    ],
    kitPrices: [],
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Ends 15 Nov 2026")).toBeVisible();
    await expect(canvas.getByText("Ends 20 Nov 2026")).toBeVisible();
    await expect(canvas.getByText("Ends 25 Nov 2026")).toBeVisible();
    await expect(canvas.queryByText("Ends 12 Nov 2026")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByText("Divinikey", { exact: true }));
    await expect(canvas.getByText("Classic Base", { exact: true })).toBeVisible();
    await expect(canvas.getByText("Shipped Oct 2026", { exact: true })).toBeVisible();
  },
});

export const VendorEndDatesOnPhone = VendorEndDates.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const PricesWithoutListingLink = meta.story({
  args: {
    listings: [
      {
        listing_id: 1,
        vendor_name: "Alpha Caps",
        regions: ["Asia"],
        url: null,
        gb_end: null,
        eta: null,
        eta_precision: null,
        ship_date: null,
        ship_date_precision: null,
        kit_prices: [{ id: 1, name: "Base Kit", amount: 65, currency: "USD" }],
      },
    ],
    kitPrices: [],
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByLabelText("Open Alpha Caps listing")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByText("Alpha Caps", { exact: true }));
    await expect(canvas.getByText("Base Kit", { exact: true })).toBeVisible();
    await expect(canvas.getByText("US$65.00", { exact: true })).toBeVisible();
  },
});

export const VendorShippingDates = meta.story({
  args: {
    listings: [
      {
        listing_id: 1,
        vendor_name: "proto[Typist]",
        regions: ["United Kingdom"],
        url: null,
        gb_end: null,
        eta: "2027-04-01",
        eta_precision: "quarter",
        ship_date: "2027-10-01",
        ship_date_precision: "month",
        kit_prices: [],
      },
    ],
    kitPrices: [],
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("ETA Q2 2027", { exact: true })).not.toBeVisible();
    await expect(canvas.getByText("Shipped Oct 2027", { exact: true })).not.toBeVisible();
    await userEvent.click(canvas.getByText("proto[Typist]", { exact: true }));
    await expect(
      canvas.getByRole("list", {
        name: "Shipping details for proto[Typist] in United Kingdom",
      }),
    ).toBeVisible();
    await expect(canvas.getByText("ETA Q2 2027", { exact: true })).toBeVisible();
    await expect(canvas.getByText("Shipped Oct 2027", { exact: true })).toBeVisible();
  },
});

export const VendorEtaOnly = meta.story({
  args: {
    listings: [
      {
        listing_id: 1,
        vendor_name: "Oblotzky Industries",
        regions: ["Europe"],
        url: null,
        gb_end: null,
        eta: "2027-04-01",
        eta_precision: "quarter",
        ship_date: null,
        ship_date_precision: null,
        kit_prices: [],
      },
    ],
    kitPrices: [],
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("ETA Q2 2027", { exact: true })).not.toBeVisible();
    await userEvent.click(canvas.getByText("Oblotzky Industries", { exact: true }));
    await expect(
      canvas.getByRole("list", { name: "Shipping details for Oblotzky Industries in Europe" }),
    ).toBeVisible();
    await expect(canvas.getByText("ETA Q2 2027", { exact: true })).toBeVisible();
  },
});
