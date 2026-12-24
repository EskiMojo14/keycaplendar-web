import { expect, it } from "vite-plus/test";

import { monthCounts } from "./months";

const counted = (...args: Parameters<typeof monthCounts>) =>
  monthCounts(...args).map(({ month, keysets }) => [month.toISOString().slice(0, 7), keysets]);

const catalogue = [
  { month: "2022-11-01", keysets: 4 },
  { month: "2023-02-01", keysets: 3 },
  { month: "2024-03-01", keysets: 1 },
];

it("covers the catalogue's months whatever the filters match, so the chart can animate between them", () => {
  const months = counted([{ month: "2023-02-01", keysets: 1 }], catalogue);
  // January 2022 to March 2024, without the empty months after it.
  expect(months).toHaveLength(27);
  expect(months[0]).toEqual(["2022-01", 0]);
  expect(months.at(-1)).toEqual(["2024-03", 0]);
  expect(months.filter(([, keysets]) => keysets)).toEqual([["2023-02", 1]]);
  expect(counted(catalogue, catalogue).map(([month]) => month)).toEqual(
    months.map(([month]) => month),
  );
});

it("includes a filtered month that the catalogue's months don't have yet", () => {
  expect(counted([{ month: "2025-02-01", keysets: 1 }], catalogue).at(-1)).toEqual(["2025-02", 1]);
});

it("adds a month after a lone January, so the chart has a line to draw", () => {
  const january = [{ month: "2023-01-01", keysets: 3 }];
  expect(counted(january, january)).toEqual([
    ["2023-01", 3],
    ["2023-02", 0],
  ]);
});
