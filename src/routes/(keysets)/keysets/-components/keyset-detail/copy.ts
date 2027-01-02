import { parseDate } from "@internationalized/date";

import { dayMonthYear, monthYearShort } from "#/shared/lib/intl/dates";
import { conjunction } from "#/shared/lib/intl/lists";
import { integer } from "#/shared/lib/intl/numbers";
import type { Keyset } from "#/shared/lib/keysets";

export function thumbnailAlt(name: string) {
  return `${name} keycaps`;
}

export function unavailableThumbnail(name: string) {
  return `${name}: image unavailable`;
}

export const vendors = "Vendors";
export const colours = "Colours";
export const sales = "Sales";
export const createdByDvorcol = "Created by dvorcol";
export const moreImages = "More images";
export const imageLoading = "Loading image";
export const imageUnavailable = "Image unavailable";
export const specifications = "Specifications";
export const profile = "Profile";
export const cherry = "Cherry";
export const manufacturer = "Manufacturer";
export const material = "Material";
export const sculpt = "Sculpt";
export const shipping = "Shipping";
export const eta = "ETA";
export const originalEta = "Original ETA";
export const shipDate = "Ship date";
export const shipped = "Shipped";
export const notShipped = "Not shipped";
export const vendorListings = "Vendor listings";
export const unlistedKitPrices = "Kit prices without a listing";
export const periodJoiner = ", ";

export const openPage = "Open page";
export const openListingTooltip = "Open";

export function openAdditionalImage(name: string, index: number) {
  return `Open ${name} image ${integer.format(index + 1)}`;
}

export function additionalImage(name: string, index: number) {
  return `${name} image ${integer.format(index + 1)}`;
}

/** `position` is the image's place among several, counted from 1. */
export function salesImage(name: string, position?: number) {
  return position === undefined ? `${name} sales` : `${name} sales ${integer.format(position)}`;
}

export function openSalesImage(title: string) {
  return `Open ${title}`;
}

export function openVendorListing(vendorName: string) {
  return `Open ${vendorName} listing`;
}

export function kitPricesFor(vendorName: string, regions?: string) {
  const location = regions ? ` in ${regions}` : "";
  return `Kit prices for ${vendorName}${location}`;
}

export function listingRegions(regions: Array<string>) {
  return conjunction.format(regions);
}

export function listingEnd(date: string) {
  const calendarDate = parseDate(date);
  return `Ends ${dayMonthYear.format(calendarDate.toDate("UTC"))}`;
}

export function listingShipDate(date: string, precision: Keyset["ship_date_precision"]) {
  return `Shipped ${shippingDate(date, precision)}`;
}

export function listingEta(date: string, precision: NonNullable<Keyset["eta_precision"]>) {
  return `ETA ${shippingDate(date, precision)}`;
}

export function listingShippingDetailsFor(vendorName: string, regions?: string) {
  const location = regions ? ` in ${regions}` : "";
  return `Shipping details for ${vendorName}${location}`;
}

export function formatKitPrice(amount: number, currency: string) {
  // oxlint-disable-next-line project/prefer-shared-intl -- The currency varies by price.
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount);
}

export function shippingDate(date: string, precision: Keyset["ship_date_precision"]) {
  const calendarDate = parseDate(date);
  const utcDate = calendarDate.toDate("UTC");
  switch (precision) {
    case "day":
      return dayMonthYear.format(utcDate);
    case "month":
      return monthYearShort.format(utcDate);
    case "quarter":
      return `Q${Math.ceil(calendarDate.month / 3)} ${calendarDate.year}`;
    case "year":
      return String(calendarDate.year);
    default:
      throw new Error("Missing or unsupported shipping date precision.");
  }
}

export const statusLabels: Record<
  NonNullable<Keyset["status"]>,
  { icon: string; canFill?: boolean; label: string }
> = {
  canceled: { icon: "cancel", label: "Cancelled" },
  closed: { icon: "check_circle", label: "Closed" },
  future: { icon: "schedule", label: "Future" },
  ongoing: { icon: "release_alert", label: "Live" },
  ic: { icon: "forum", label: "Interest check" },
};
