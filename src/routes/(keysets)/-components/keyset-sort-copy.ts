import { integer } from "#/shared/lib/intl/numbers";

export const sortLabel = "Sort";
export const sort = {
  sortBy: "Sort by",
  order: "Sort order",
  noDate: "No date",
  quarter: (quarter: number, year: number) => `Q${quarter} ${year}`,
  bestMatch: "Best match",
  name: "Name",
  designer: "Designer",
  vendor: "Vendor",
  groupBuy: "Group-buy launch",
  groupBuyEnd: "Group-buy end",
  interestCheck: "IC date",
  added: "Date added",
  updated: "Last updated",
  ascending: "A-Z",
  descending: "Z-A",
  oldest: "Oldest",
  newest: "Newest",
} as const;

export const grouping = {
  count: (count: number) => `(${integer.format(count)})`,
  label: "Group by",
  none: "None",
  profile: "Profile",
  designer: "Designer",
  vendor: "Vendor",
  noVendor: "No vendor",
  groupBuy: "Group-buy month",
  interestCheck: "IC month",
  added: "Month added",
  updated: "Month updated",
} as const;
