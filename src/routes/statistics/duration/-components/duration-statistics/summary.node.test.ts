import { describe, expect, it } from "vite-plus/test";

import { histogramBins, summarise } from "./summary";

describe("summarise", () => {
  it("averages the middle pair of an even count and keeps the shorter of tied modes", () => {
    expect(summarise([2, 2, 4, 4, 6, 10])).toEqual({
      count: 6,
      mean: 28 / 6,
      median: 4,
      mode: 2,
      min: 2,
      max: 10,
      deviation: expect.closeTo(3.011, 3),
    });
  });

  it("leaves out the deviation of a single set", () => {
    expect(summarise([7])).toMatchObject({ median: 7, mode: 7, deviation: undefined });
  });
});

describe("histogramBins", () => {
  it("gathers durations past the 99th percentile into a final bin", () => {
    const durations = [...Array.from({ length: 99 }, (_, index) => (index % 3) + 1), 300];
    expect(histogramBins(durations)).toEqual([
      { value: 1, keysets: 33, overflow: false },
      { value: 2, keysets: 33, overflow: false },
      { value: 3, keysets: 33, overflow: false },
      { value: 4, keysets: 1, overflow: true },
    ]);
  });
});
