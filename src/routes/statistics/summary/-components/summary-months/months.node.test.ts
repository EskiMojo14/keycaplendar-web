import { expect, it } from "vite-plus/test";

import { monthCounts } from "./months";

const counted = (months: Parameters<typeof monthCounts>[0]) =>
  monthCounts(months).map(({ month, keysets }) => [month.toISOString().slice(0, 7), keysets]);

it("starts in January, so the chart always has a year to label", () => {
  expect(
    counted([
      { month: "2023-02-01", keysets: 2 },
      { month: "2023-04-01", keysets: 1 },
    ]),
  ).toEqual([
    ["2023-01", 0],
    ["2023-02", 2],
    ["2023-03", 0],
    ["2023-04", 1],
  ]);
});

it("adds a month after a lone January, so the chart has a line to draw", () => {
  expect(counted([{ month: "2023-01-01", keysets: 3 }])).toEqual([
    ["2023-01", 3],
    ["2023-02", 0],
  ]);
});
