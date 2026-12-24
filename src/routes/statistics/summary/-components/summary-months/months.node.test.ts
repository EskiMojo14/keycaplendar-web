import { expect, it } from "vite-plus/test";

import { monthCounts } from "./months";

it("covers every month of the chosen years, so the chart can animate between filters", () => {
  const months = monthCounts(
    [
      { month: "2022-11-01", keysets: 2 },
      { month: "2023-02-01", keysets: 1 },
    ],
    [2022, 2024],
  );
  expect(months).toHaveLength(36);
  expect(months[0]?.month).toEqual(new Date("2022-01-01"));
  expect(months.at(-1)?.month).toEqual(new Date("2024-12-01"));
  expect(months.filter(({ keysets }) => keysets > 0)).toEqual([
    { month: new Date("2022-11-01"), keysets: 2 },
    { month: new Date("2023-02-01"), keysets: 1 },
  ]);
});
