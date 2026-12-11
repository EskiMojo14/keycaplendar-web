import { expect, test } from "vite-plus/test";

import { batchQuery, iterateQuery } from "./supabase";

function createBatchQuery<T>(pages: Array<Array<T> | Error>) {
  const ranges: Array<[number, number]> = [];
  const signals: Array<AbortSignal> = [];
  let pageIndex = 0;

  const query = {
    range(from: number, to: number) {
      ranges.push([from, to]);
      return {
        abortSignal(signal: AbortSignal) {
          signals.push(signal);
          return {
            async throwOnError() {
              const page = pages[pageIndex];
              pageIndex += 1;
              if (!page) throw new Error("Unexpected batch request");
              if (page instanceof Error) throw page;
              return { data: page };
            },
          };
        },
      };
    },
  };

  return { query, ranges, signals };
}

test("collects rows from multiple pages into an array", async () => {
  const firstPage = Array.from({ length: 1000 }, (_, index) => index);
  const lastPage = [1000, 1001];
  const { query } = createBatchQuery([firstPage, lastPage]);
  const signal = new AbortController().signal;

  const result = await batchQuery(query, signal);

  expect(result).toEqual([...firstPage, ...lastPage]);
});

test("requests a final empty page when the result fills a complete range", async () => {
  const firstPage = Array.from({ length: 1000 }, (_, index) => index);
  const { query, ranges } = createBatchQuery([firstPage, []]);
  const rows = iterateQuery(query, new AbortController().signal);

  const result = await Array.fromAsync(rows);

  expect(result).toEqual(firstPage);
  expect(ranges).toEqual([
    [0, 999],
    [1000, 1999],
  ]);
});

test("fetches pages lazily and stops without requesting another page on early exit", async () => {
  const firstPage = Array.from({ length: 1000 }, (_, index) => index);
  const { query, ranges } = createBatchQuery([firstPage, [1000]]);
  const rows = iterateQuery(query, new AbortController().signal);
  const received: Array<number> = [];

  expect(ranges).toEqual([]);
  for await (const row of rows) {
    received.push(row);
    if (row === 999) break;
  }

  expect(received).toEqual(firstPage);
  expect(ranges).toEqual([[0, 999]]);
});

test("yields earlier rows before propagating a later page error", async () => {
  const firstPage = Array.from({ length: 1000 }, (_, index) => index);
  const error = new Error("Second page failed");
  const { query, ranges, signals } = createBatchQuery([firstPage, error]);
  const signal = new AbortController().signal;
  const received: Array<number> = [];

  async function consumeRows() {
    for await (const row of iterateQuery(query, signal)) {
      received.push(row);
    }
  }

  await expect(consumeRows()).rejects.toBe(error);
  expect(received).toEqual(firstPage);
  expect(ranges).toEqual([
    [0, 999],
    [1000, 1999],
  ]);
  expect(signals).toEqual([signal, signal]);
});
