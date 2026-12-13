import { parseDate } from "@internationalized/date";

import type { Keyset } from "#/shared/lib/keysets";

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function thumbnailAlt(name: string) {
  return `${name} keycaps`;
}

export function unavailableThumbnail(name: string) {
  return `${name}: image unavailable`;
}

export const periodJoiner = ", ";

export const openPage = "Open page";

export function shipped(date: Keyset["ship_date"], precision: Keyset["ship_date_precision"]) {
  if (!date) return "Shipped";

  const calendarDate = parseDate(date);
  const utcDate = calendarDate.toDate("UTC");
  switch (precision) {
    case "day":
      return `Shipped ${dayFormatter.format(utcDate)}`;
    case "month":
      return `Shipped ${monthFormatter.format(utcDate)}`;
    case "quarter":
      return `Shipped Q${Math.ceil(calendarDate.month / 3)} ${calendarDate.year}`;
    case "year":
      return `Shipped ${calendarDate.year}`;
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
