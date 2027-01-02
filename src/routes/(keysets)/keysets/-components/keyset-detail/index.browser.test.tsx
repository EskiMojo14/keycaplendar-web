import { createClient } from "@supabase/supabase-js";
import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { network } from "virtual:msw";
import { expect, onTestFinished, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  CollectionsButton,
  DetailActions,
  SavedSetButtons,
} from "#/routes/(keysets)/keysets/-components/detail-actions";
import { SnackbarHost } from "#/shared/components/snackbar";
import type { UserKeysetCategory } from "#/shared/lib/keysets/saved";
import { savedSetMembershipKey } from "#/shared/lib/keysets/saved-queries";
import { selectSnackbars } from "#/shared/lib/snackbar";
import { PreferencesAction } from "#test/browser/preferences-action";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich as katLichFixture } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import type { Database } from "#types/supabase";

import { KeysetDetail } from ".";

import "./index.css";

const katLich = { ...katLichFixture, sales_images: [] };
const shareUrl = `https://keycaplendar.eskimojo.dev/keysets/${katLich.id}/KAT%20Lich`;

test("groups non-generic colours and keeps codes without a hex", async () => {
  const generic = {
    system_name: "Other generic system",
    color_code: "Purple",
    hex: "#800080",
    allow_copy: false,
    is_primary: false,
    is_accent: false,
    is_generic: true,
  };
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        keyset_colors: [
          ...katLich.keyset_colors,
          { ...generic, system_name: "RAL", color_code: "9003", hex: "#ecece7", is_generic: false },
          { ...generic, system_name: "RAL", color_code: "No hex", hex: null, is_generic: false },
          generic,
        ],
      }}
    />,
  );
  await expect.element(page.getByRole("heading", { name: "Colours" })).toBeVisible();
  const pantone = page.getByRole("heading", { name: "Pantone" }).element().closest("section");
  const ral = page.getByRole("heading", { name: "RAL" }).element().closest("section");
  expect(pantone?.textContent).toContain("2085 C");
  expect(pantone?.textContent).toContain("2008 C");
  expect(ral?.textContent).toContain("9003");
  expect(ral?.textContent).toContain("No hex");
  const unknownColour = page.getByText("No hex").element().closest(".chip");
  expect(unknownColour?.querySelector('[aria-hidden="true"]')?.textContent).toContain(
    "format_color_fill",
  );
  await expect.element(page.getByText("Purple")).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("heading", { name: "Other generic system" }))
    .not.toBeInTheDocument();

  await rerender(<KeysetDetail keyset={{ ...katLich, thumbnail: "", keyset_colors: [generic] }} />);
  await expect.element(page.getByRole("heading", { name: "Colours" })).not.toBeInTheDocument();
});

test("opens the sales image below vendors and restores focus on close", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "" }} />,
  );
  await expect.element(page.getByRole("heading", { name: "Sales" })).not.toBeInTheDocument();

  await rerender(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        sales_images: [{ id: 1, url: wsMizuThumbnail, third_party: false }],
        listings: [
          {
            listing_id: 1,
            vendor_name: "Protozoa",
            regions: ["Europe"],
            url: null,
            gb_end: null,
            eta: null,
            eta_precision: null,
            ship_date: null,
            ship_date_precision: null,
            kit_prices: [],
          },
        ],
      }}
    />,
  );
  const vendors = page.getByRole("heading", { name: "Vendors" });
  const sales = page.getByRole("heading", { name: "Sales" });
  await expect.element(sales).toBeVisible();
  expect(
    vendors.element().compareDocumentPosition(sales.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  const trigger = page.getByRole("button", { name: "Open KAT Lich sales" });
  await trigger.click();
  const lightbox = page.getByRole("dialog", { name: "KAT Lich sales" });
  await expect.element(lightbox).toBeVisible();
  await expect
    .element(lightbox.getByRole("button", { name: "Next image" }))
    .not.toBeInTheDocument();
  await expect
    .element(lightbox.getByRole("img", { name: "KAT Lich sales" }))
    .toHaveAttribute("src", wsMizuThumbnail);
  await expect
    .element(lightbox.getByRole("link", { name: "Open original" }))
    .toHaveAttribute("href", wsMizuThumbnail);
  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
});

test("shows several sales images in order, each with its own attribution", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        sales_images: [
          { id: 2, url: wsMizuThumbnail, third_party: true },
          { id: 1, url: katLichThumbnail, third_party: false },
        ],
      }}
    />,
  );
  const first = page.getByRole("button", { name: "Open KAT Lich sales 1" });
  const second = page.getByRole("button", { name: "Open KAT Lich sales 2" });
  await expect.element(first).toBeVisible();
  const slides = page.getByRole("region", { name: "Sales" }).getByRole("group");
  await expect.element(slides.nth(0).getByText("Created by dvorcol")).not.toBeInTheDocument();
  await expect.element(slides.nth(1).getByText("Created by dvorcol")).toBeVisible();

  await second.click();
  const lightbox = page.getByRole("dialog", { name: "KAT Lich sales 2" });
  await expect
    .element(lightbox.getByRole("img", { name: "KAT Lich sales 2" }))
    .toHaveAttribute("src", katLichThumbnail);
  await lightbox.getByRole("button", { name: "Previous image" }).click();
  await expect
    .element(page.getByRole("dialog").getByRole("img", { name: "KAT Lich sales 1" }))
    .toHaveAttribute("src", wsMizuThumbnail);
});

test("keeps the sales image accessible when the preview fails", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        sales_images: [{ id: 1, url: "/missing-sales-image.png", third_party: false }],
      }}
    />,
  );
  await expect.element(page.getByText("Image unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Open KAT Lich sales" }).click();
  await expect.element(page.getByRole("dialog", { name: "KAT Lich sales" })).toBeVisible();
  await expect
    .element(page.getByRole("link", { name: "Open original" }))
    .toHaveAttribute("href", "/missing-sales-image.png");
});

test("shows feedback while the sales image loads", async () => {
  const imageResponse = await fetch(wsMizuThumbnail);
  expect(imageResponse.ok).toBe(true);
  const image = await imageResponse.blob();
  const releaseImage = Promise.withResolvers<void>();
  onTestFinished(() => releaseImage.resolve());
  network.use(
    http.get("*/delayed-sales.jpg", async () => {
      await releaseImage.promise;
      return new HttpResponse(image, { headers: { "Content-Type": "image/jpeg" } });
    }),
  );

  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        sales_images: [{ id: 1, url: "/delayed-sales.jpg", third_party: false }],
      }}
    />,
  );
  await expect.element(page.getByText("Loading image")).toBeVisible();
  releaseImage.resolve();
  await expect.element(page.getByText("Loading image")).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Open KAT Lich sales" })).toBeVisible();
});

test("browses supporting images separately from the main thumbnail", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail keyset={{ ...katLich, thumbnail: katLichThumbnail }} />,
  );
  await expect.element(page.getByRole("heading", { name: "More images" })).not.toBeInTheDocument();

  await rerender(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: katLichThumbnail,
        supplemental_images: [katLichThumbnail, wsMizuThumbnail, katLichThumbnail, wsMizuThumbnail],
      }}
    />,
  );
  await expect.element(page.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "More images" })).toBeVisible();
  const image = page.getByRole("button", { name: "Open KAT Lich image 2" });
  await image.click();
  const lightbox = page.getByRole("dialog", { name: "KAT Lich image 2" });
  await expect.element(lightbox).toBeVisible();
  await expect
    .element(lightbox.getByRole("img", { name: "KAT Lich image 2" }))
    .toHaveAttribute("src", wsMizuThumbnail);
  await expect
    .element(lightbox.getByRole("link", { name: "Open original" }))
    .toHaveAttribute("href", wsMizuThumbnail);
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("dialog").getByRole("img", { name: "KAT Lich image 3" }))
    .toHaveAttribute("src", katLichThumbnail);
  await userEvent.keyboard("{Escape}");
  await expect.element(image).toHaveFocus();
  page.getByRole("button", { name: "Next item" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("3 of 4")).toBeVisible();

  await rerender(
    <KeysetDetail
      keyset={{ ...katLich, thumbnail: katLichThumbnail, supplemental_images: [wsMizuThumbnail] }}
    />,
  );
  await expect.element(page.getByRole("button", { name: "Open KAT Lich image 1" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Next item" })).not.toBeInTheDocument();
});

test("shows feedback when a supporting image cannot load", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{ ...katLich, thumbnail: "", supplemental_images: ["/missing-image.png"] }}
    />,
  );
  await expect.element(page.getByText("Image unavailable")).toBeVisible();
});

test("updates carousel navigation when supporting images load", async () => {
  const imageResponse = await fetch(wsMizuThumbnail);
  expect(imageResponse.ok).toBe(true);
  const image = await imageResponse.blob();
  const requestStarted = Promise.withResolvers<void>();
  const releaseImage = Promise.withResolvers<void>();
  onTestFinished(() => releaseImage.resolve());
  network.use(
    http.get("*/delayed-carousel.jpg", async () => {
      requestStarted.resolve();
      await releaseImage.promise;
      return new HttpResponse(image, { headers: { "Content-Type": "image/jpeg" } });
    }),
  );

  await page.renderWithProviders(
    <div style={{ width: 520 }}>
      <KeysetDetail
        keyset={{
          ...katLich,
          thumbnail: "",
          supplemental_images: ["/delayed-carousel.jpg", "/delayed-carousel.jpg"],
        }}
      />
    </div>,
  );
  await requestStarted.promise;
  const next = page.getByRole("button", { name: "Next item" });
  await expect.element(next).toHaveAttribute("aria-disabled", "true");
  releaseImage.resolve();
  await expect.element(next).toHaveAttribute("aria-disabled", "false");
  await userEvent.click(next);
  await expect.element(page.getByText("2 of 2")).toBeVisible();
});

test("shows available specifications as terms and values and omits missing facts", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        manufacturer: "GMK",
        material: "ABS",
        sculpt: "R-1 / R2",
      }}
    />,
  );

  await expect.element(page.getByRole("heading", { name: "Specifications" })).toBeVisible();
  await expect.element(page.getByRole("term").filter({ hasText: "Profile" })).toBeVisible();
  await expect.element(page.getByRole("definition").filter({ hasText: "KAT" })).toBeVisible();
  await expect.element(page.getByRole("term").filter({ hasText: "Manufacturer" })).toBeVisible();
  await expect.element(page.getByRole("definition").filter({ hasText: "GMK" })).toBeVisible();
  await expect.element(page.getByRole("term").filter({ hasText: "Material" })).toBeVisible();
  await expect.element(page.getByRole("definition").filter({ hasText: "ABS" })).toBeVisible();
  await expect.element(page.getByRole("term").filter({ hasText: "Sculpt" })).toBeVisible();
  await expect.element(page.getByRole("definition").filter({ hasText: "R-1 / R2" })).toBeVisible();

  await rerender(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", material: "ABS", sculpt: null }} />,
  );
  await expect.element(page.getByRole("term").filter({ hasText: "Material" })).toBeVisible();
  await expect
    .element(page.getByRole("term").filter({ hasText: "Manufacturer" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("term").filter({ hasText: "Sculpt" }))
    .not.toBeInTheDocument();

  await rerender(<KeysetDetail keyset={{ ...katLich, thumbnail: "", sculpt: null }} />);
  await expect.element(page.getByRole("definition").filter({ hasText: "KAT" })).toBeVisible();
  await expect
    .element(page.getByRole("term").filter({ hasText: "Material" }))
    .not.toBeInTheDocument();
});

test("displays Cherry for profiles marked as Cherry without changing the set name", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{ ...katLich, profile: "GMK", profile_info: { cherry: true }, thumbnail: "" }}
    />,
  );
  await expect.element(page.getByRole("heading", { name: "GMK Lich" })).toBeVisible();
  await expect.element(page.getByRole("definition").filter({ hasText: "Cherry" })).toBeVisible();
});

test("listing rows expand to show prices while keeping vendor links available", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        listings: [
          {
            listing_id: 1,
            vendor_name: "Divinikey",
            regions: ["America"],
            url: "https://divinikey.com/products/swg-space-cadet-keycaps",
            gb_end: "2020-02-02",
            eta: null,
            eta_precision: null,
            ship_date: null,
            ship_date_precision: null,
            kit_prices: [{ id: 1, name: "Classic Base", amount: 65, currency: "USD" }],
          },
          {
            listing_id: 2,
            vendor_name: "Oblotzky Industries",
            regions: ["Europe"],
            url: "https://oblotzky.industries/products/swg-cadet",
            gb_end: "2020-01-31",
            eta: null,
            eta_precision: null,
            ship_date: null,
            ship_date_precision: null,
            kit_prices: [],
          },
          {
            listing_id: 3,
            vendor_name: "Alpha Caps",
            regions: ["Asia"],
            url: null,
            gb_end: null,
            eta: null,
            eta_precision: null,
            ship_date: null,
            ship_date_precision: null,
            kit_prices: [],
          },
        ],
      }}
    />,
  );

  const disclosure = page.getByText("Divinikey", { exact: true });
  await expect.element(page.getByText("Ends 2 Feb 2020")).toBeVisible();
  await expect.element(page.getByText("Ends 31 Jan 2020")).not.toBeInTheDocument();
  const vendorLink = page.getByRole("link", { name: "Open Divinikey listing" });
  await expect
    .element(vendorLink)
    .toHaveAttribute("href", "https://divinikey.com/products/swg-space-cadet-keycaps");
  const vendorRows = page.getByRole("list", { name: "Vendor listings" }).getByRole("listitem");
  expect(vendorRows.nth(0).element().textContent).toContain("Divinikey");
  expect(vendorRows.nth(1).element().textContent).toContain("Alpha Caps");
  expect(vendorRows.nth(2).element().textContent).toContain("Oblotzky Industries");
  await expect
    .element(page.getByRole("heading", { name: "Kit prices without a listing" }))
    .not.toBeInTheDocument();
  await expect.element(page.getByText("Classic Base", { exact: true })).not.toBeVisible();
  const summary = disclosure.element().closest("summary");
  if (!summary) throw new Error("Missing listing disclosure");
  summary.focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("Classic Base", { exact: true })).toBeVisible();
  await expect.element(page.getByText("US$65.00", { exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("link", { name: "Open Oblotzky Industries listing" }))
    .toBeVisible();
});

test("shows prices without a non-functional action when a vendor has no URL", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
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
      }}
    />,
  );
  await expect.element(page.getByLabelText("Open Alpha Caps listing")).not.toBeInTheDocument();
  await page.getByText("Alpha Caps", { exact: true }).click();
  await expect.element(page.getByText("Base Kit", { exact: true })).toBeVisible();
  await expect.element(page.getByText("US$65.00", { exact: true })).toBeVisible();
});

test("shows a vendor end date when the set has no end date", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        gb_end: null,
        listings: [
          {
            listing_id: 1,
            vendor_name: "Divinikey",
            regions: [],
            url: "https://divinikey.com",
            gb_end: "2020-02-02",
            eta: null,
            eta_precision: null,
            ship_date: null,
            ship_date_precision: null,
            kit_prices: [],
          },
        ],
      }}
    />,
  );
  await expect.element(page.getByText("Ends 2 Feb 2020")).toBeVisible();
  await expect.element(page.getByRole("link", { name: "Open Divinikey listing" })).toBeVisible();
});

test("shows an ETA alongside a vendor's ship date", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        listings: [
          {
            listing_id: 1,
            vendor_name: "Divinikey",
            regions: ["America"],
            url: null,
            gb_end: null,
            eta: "2027-04-01",
            eta_precision: "month",
            ship_date: "2027-10-01",
            ship_date_precision: "month",
            kit_prices: [],
          },
        ],
      }}
    />,
  );

  await expect.element(page.getByText("ETA Apr 2027", { exact: true })).not.toBeVisible();
  await expect.element(page.getByText("Shipped Oct 2027", { exact: true })).not.toBeVisible();
  await page.getByText("Divinikey", { exact: true }).click();

  const shippingDetails = page.getByRole("list", {
    name: "Shipping details for Divinikey in America",
  });
  await expect.element(shippingDetails).toBeVisible();
  await expect.element(shippingDetails.getByText("ETA Apr 2027", { exact: true })).toBeVisible();
  await expect
    .element(shippingDetails.getByText("Shipped Oct 2027", { exact: true }))
    .toBeVisible();
});

test("a vendor ETA makes the listing expandable without a ship date", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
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
      }}
    />,
  );

  await expect.element(page.getByText("ETA Q2 2027", { exact: true })).not.toBeVisible();
  const summary = page
    .getByText("Oblotzky Industries", { exact: true })
    .element()
    .closest("summary");
  if (!summary) throw new Error("Missing listing disclosure");
  summary.focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(
      page.getByRole("list", {
        name: "Shipping details for Oblotzky Industries in Europe",
      }),
    )
    .toBeVisible();
  await expect.element(page.getByText("ETA Q2 2027", { exact: true })).toBeVisible();
});

test("shows kit prices without a listing below the vendor list", async () => {
  await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        listings: [
          {
            listing_id: 1,
            vendor_name: "Divinikey",
            regions: ["America"],
            url: "https://divinikey.com/products/swg-space-cadet-keycaps",
            gb_end: null,
            eta: null,
            eta_precision: null,
            ship_date: null,
            ship_date_precision: null,
            kit_prices: [{ id: 1, name: "Listed Base", amount: 65, currency: "USD" }],
          },
        ],
        kit_prices: [
          { id: 2, listing_id: null, name: "Community Kit", amount: 70, currency: "USD" },
        ],
      }}
    />,
  );

  const unlistedKits = page.getByRole("list", { name: "Kit prices without a listing" });
  await expect.element(unlistedKits).toBeVisible();
  await expect.element(page.getByText("Community Kit", { exact: true })).toBeVisible();
  await expect.element(page.getByText("US$70.00", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Listed Base", { exact: true })).not.toBeVisible();
});

test("shows the interest-check date alongside or instead of the group-buy period", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "" }} />,
  );
  await expect.element(page.getByText("7 Jan until 31 Jan 2020")).toBeVisible();
  await expect.element(page.getByText("IC posted 31 Oct 2019")).toBeVisible();

  await rerender(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", gb_launch: null, gb_end: null }} />,
  );
  await expect.element(page.getByText("IC posted 31 Oct 2019")).toBeVisible();
  await expect.element(page.getByText("7 Jan until 31 Jan 2020")).not.toBeInTheDocument();

  await rerender(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", gb_launch: null, gb_end: "2020-01-31" }} />,
  );
  await expect.element(page.getByText("Until 31 Jan 2020")).toBeVisible();
  await expect.element(page.getByText("IC posted 31 Oct 2019")).toBeVisible();
});

test("shows whether a closed keyset has shipped when its shipping status is known", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", shipped: true }} />,
  );
  await expect.element(page.getByText("Closed", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Shipped", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Not shipped", { exact: true })).not.toBeInTheDocument();

  await rerender(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        shipped: false,
        ship_date: "2021-04-01",
        ship_date_precision: "day",
      }}
    />,
  );
  await expect.element(page.getByText("Closed", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Shipped", { exact: true })).not.toBeInTheDocument();
  await expect.element(page.getByText("Not shipped", { exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("definition").filter({ hasText: "1 Apr 2021" }))
    .not.toBeInTheDocument();

  await rerender(<KeysetDetail keyset={{ ...katLich, thumbnail: "", shipped: null }} />);
  await expect.element(page.getByText("Closed", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Shipped", { exact: true })).not.toBeInTheDocument();
  await expect.element(page.getByText("Not shipped", { exact: true })).not.toBeInTheDocument();
});

test.each(["ic", "future", "ongoing", "canceled"] as const)(
  "does not show Not shipped for a %s keyset",
  async (status) => {
    await page.renderWithProviders(
      <KeysetDetail keyset={{ ...katLich, thumbnail: "", shipped: false, status }} />,
    );
    await expect.element(page.getByText("Not shipped", { exact: true })).not.toBeInTheDocument();
  },
);

test("shows available shipping estimates independently, including after shipping", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        eta: "2027-07-01",
        eta_precision: "quarter",
        original_eta: "2027-03-01",
        original_eta_precision: "month",
        ship_date: "2028-01-01",
        ship_date_precision: "year",
      }}
    />,
  );
  await expect.element(page.getByRole("heading", { name: "Shipping" })).toBeVisible();
  await expect.element(page.getByRole("term").filter({ hasText: "Original ETA" })).toBeVisible();
  await expect.element(page.getByRole("definition").filter({ hasText: "Q3 2027" })).toBeVisible();
  await expect.element(page.getByRole("definition").filter({ hasText: "Mar 2027" })).toBeVisible();
  const terms = page.getByRole("term").filter({ hasText: /Original ETA|Ship date|ETA/ });
  await expect.element(terms.nth(0).getByText("Original ETA", { exact: true })).toBeVisible();
  await expect.element(terms.nth(1).getByText("ETA", { exact: true })).toBeVisible();
  await expect.element(terms.nth(2).getByText("Ship date", { exact: true })).toBeVisible();

  await rerender(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        original_eta: "2027-01-01",
        original_eta_precision: "year",
      }}
    />,
  );
  await expect.element(page.getByRole("definition").filter({ hasText: "2027" })).toBeVisible();
  await expect.element(page.getByRole("term").filter({ hasText: /^ETA$/ })).not.toBeInTheDocument();

  await rerender(<KeysetDetail keyset={{ ...katLich, thumbnail: "" }} />);
  await expect.element(page.getByRole("heading", { name: "Shipping" })).not.toBeInTheDocument();
});

test.each([
  { precision: "day", date: "2027-04-02", label: "2 Apr 2027" },
  { precision: "month", date: "2027-04-01", label: "Apr 2027" },
  { precision: "quarter", date: "2027-04-01", label: "Q2 2027" },
  { precision: "year", date: "2027-01-01", label: "2027" },
] as const)("shows ETA at $precision precision", async ({ precision, date, label }) => {
  await page.renderWithProviders(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", eta: date, eta_precision: precision }} />,
  );
  await expect.element(page.getByRole("definition").filter({ hasText: label })).toBeVisible();
});

test.each([
  { precision: "day", date: "2021-04-01", label: "1 Apr 2021" },
  { precision: "month", date: "2021-04-01", label: "Apr 2021" },
  { precision: "quarter", date: "2021-04-01", label: "Q2 2021" },
  { precision: "year", date: "2021-01-01", label: "2021" },
] as const)(
  "shows the shipping date at $precision precision",
  async ({ precision, date, label }) => {
    await page.renderWithProviders(
      <KeysetDetail
        keyset={{
          ...katLich,
          thumbnail: "",
          shipped: true,
          ship_date: date,
          ship_date_precision: precision,
        }}
      />,
    );
    await expect.element(page.getByText("Shipped", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("term").filter({ hasText: "Ship date" })).toBeVisible();
    await expect.element(page.getByRole("definition").filter({ hasText: label })).toBeVisible();
  },
);

test("failed saved-set refetches keep cached controls and report retryable snackbars", async () => {
  let failing = false;
  let requests = 0;
  network.use(
    http.get("*/rest/v1/user_keysets", () => {
      requests += 1;
      return failing
        ? HttpResponse.json({ message: "Unavailable" }, { status: 400 })
        : HttpResponse.json([{ category: "favorites" }]);
    }),
    http.get("*/rest/v1/collections", () => HttpResponse.json([])),
  );
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  const supabase = createClient<Database>("https://example.test", "test-publishable-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const accountId = "00000000-0000-4000-8000-000000000001";
  const { queryClient } = await page.renderWithProviders(
    <>
      <DetailActions
        keysetId={katLich.id}
        creator={{ name: "Alex Morgan" }}
        accountId={accountId}
        supabase={supabase}
        shareUrl={shareUrl}
        seedColor={katLich.seed_color}
      />
      <SnackbarHost />
    </>,
  );
  const favourite = page.getByRole("button", { name: "Favourite", exact: true });
  await expect.element(favourite).toBePressed();

  failing = true;
  await queryClient.invalidateQueries({ queryKey: savedSetMembershipKey(accountId, katLich.id) });
  const notification = page.getByRole("region", { name: "Notifications" });
  const error = notification.getByText("Could not load saved-set status.", { exact: true });
  await expect.element(error).toBeVisible();
  await expect.element(favourite).toBePressed();
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();

  const previousRequests = requests;
  await notification.getByRole("button", { name: "Retry" }).click();
  await expect.poll(() => requests, { timeout: 5000 }).toBe(previousRequests + 2);
  await expect.element(error).toBeVisible();
  failing = false;
  await notification.getByRole("button", { name: "Retry" }).click();
  await expect.element(error).not.toBeInTheDocument();
  await expect.element(favourite).toBePressed();
  expect(log).toHaveBeenCalled();
});

test("collections that fail to load can still be opened, and mark the button once they load", async () => {
  let failing = true;
  network.use(
    http.get("*/rest/v1/user_keysets", () => HttpResponse.json([{ category: "favorites" }])),
    http.get("*/rest/v1/collections", () =>
      failing
        ? HttpResponse.json({ message: "Unavailable" }, { status: 400 })
        : HttpResponse.json([
            {
              id: "00000000-0000-4000-8000-000000000002",
              name: "Wish list",
              share_token: null,
              collection_keysets: [{ keyset_id: katLich.id }],
            },
          ]),
    ),
  );
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  const supabase = createClient<Database>("https://example.test", "test-publishable-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await page.renderWithProviders(
    <DetailActions
      keysetId={katLich.id}
      creator={{ name: "Alex Morgan" }}
      accountId="00000000-0000-4000-8000-000000000001"
      supabase={supabase}
      shareUrl={shareUrl}
      seedColor={katLich.seed_color}
    />,
    { queryClient },
  );
  const button = page.getByRole("button", { name: "Save to collection", exact: true });
  await expect
    .poll(() => log.mock.calls)
    .toContainEqual(["Could not load collections.", expect.anything()]);
  await expect.element(page.getByRole("button", { name: "Favourite", exact: true })).toBePressed();
  await expect.element(button).toHaveAccessibleDescription("");

  failing = false;
  await button.click();
  await expect.element(page.getByRole("option", { name: "Wish list Private" })).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect.element(button).toHaveAccessibleDescription("In 1 collection");
});

test("a saved collection choice stays selected when refreshing the collections fails", async () => {
  let failing = false;
  network.use(
    http.get("*/rest/v1/user_keysets", () => HttpResponse.json([])),
    http.get("*/rest/v1/collections", () =>
      failing
        ? HttpResponse.json({ message: "Unavailable" }, { status: 400 })
        : HttpResponse.json([
            {
              id: "00000000-0000-4000-8000-000000000002",
              name: "Wish list",
              share_token: null,
              collection_keysets: [],
            },
          ]),
    ),
    http.post("*/rest/v1/collection_keysets", () => {
      failing = true;
      return new HttpResponse(null, { status: 201 });
    }),
  );
  const supabase = createClient<Database>("https://example.test", "test-publishable-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { store } = await page.renderWithProviders(
    <>
      <DetailActions
        keysetId={katLich.id}
        creator={{ name: "Alex Morgan" }}
        accountId="00000000-0000-4000-8000-000000000001"
        supabase={supabase}
        shareUrl={shareUrl}
        seedColor={katLich.seed_color}
      />
      <SnackbarHost />
    </>,
    { queryClient },
  );
  const button = page.getByRole("button", { name: "Save to collection", exact: true });
  await button.click();
  const option = page.getByRole("option", { name: "Wish list Private" });
  await option.click();
  await expect
    .poll(() => selectSnackbars(store.getState()).map(({ message }) => message))
    .toEqual(["Could not refresh your collections."]);
  await expect.element(option).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect.element(button).toHaveAccessibleDescription("In 1 collection");
});

function SavedSetsExample() {
  const [selected, setSelected] = useState<Array<UserKeysetCategory>>([]);
  return (
    <KeysetDetail
      keyset={{ ...katLich, thumbnail: "", seed_color: null }}
      actions={
        <SavedSetButtons
          keysetId={katLich.id}
          shareUrl={shareUrl}
          selected={selected}
          seedColor={katLich.seed_color}
          renderCollectionsButton={({ vertical }) => (
            <CollectionsButton vertical={vertical} onClick={() => {}} />
          )}
          onToggle={({ category, selected: wasSelected }) =>
            setSelected((previous) =>
              wasSelected ? previous.filter((item) => item !== category) : [...previous, category],
            )
          }
        />
      }
    />
  );
}

test("saved-set actions retain their selection across responsive layouts", async () => {
  onTestFinished(async () => {
    await page.viewport(1280, 800);
  });
  await page.viewport(904, 800);
  await page.renderWithProviders(<SavedSetsExample />);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  await page.getByRole("button", { name: "Favourite" }).click();
  await expect.element(page.getByRole("button", { name: "Favourite" })).toBePressed();

  await page.viewport(905, 800);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  const favourite = page.getByRole("button", { name: "Favourite" });
  await expect.element(favourite).toBePressed();
  await favourite.click();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.element(page.getByRole("button", { name: "Hidden" })).toBePressed();

  await page.viewport(904, 800);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Favourite" })).not.toBePressed();
  await expect.element(page.getByRole("button", { name: "Hidden" })).toBePressed();
});

test("the seed-colour action updates the preference shown in the dialog", async () => {
  await page.renderWithProviders(
    <>
      <SavedSetsExample />
      <PreferencesAction />
    </>,
  );
  const seed = page.getByRole("button", { name: "Seed colour" });
  await seed.click();
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("tab", { name: "Seed colour" }).click();
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("493C59");
});

test("a keyset without a seed colour cannot change the preference", async () => {
  await page.renderWithProviders(
    <>
      <SavedSetButtons
        keysetId={katLich.id}
        shareUrl={shareUrl}
        selected={[]}
        seedColor={null}
        onToggle={() => {}}
        renderCollectionsButton={({ vertical }) => (
          <CollectionsButton vertical={vertical} onClick={() => {}} />
        )}
      />
      <PreferencesAction />
    </>,
  );
  const action = page.getByRole("button", { name: "Seed colour unavailable" });
  await expect.element(action).toHaveAttribute("aria-disabled", "true");
  action.element().focus();
  await userEvent.keyboard("{Enter}");
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("tab", { name: "Seed colour" }).click();
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("009688");
});
