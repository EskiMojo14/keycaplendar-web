export const sortLabel = "Sort";
export const sort = {
  sortBy: "Sort by",
  order: "Sort order",
  grouped: "Grouped",
  noDate: "No date",
  quarter: (quarter: number, year: number) => `Q${quarter} ${year}`,
  bestMatch: "Best match",
  name: "Name",
  groupBuy: "Group-buy launch",
  interestCheck: "IC date",
  ascending: "A-Z",
  descending: "Z-A",
  oldest: "Oldest",
  newest: "Newest",
} as const;
