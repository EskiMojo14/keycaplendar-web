import { expect, test } from "vite-plus/test";

import { reviewTransitionTypes } from "./-transitions";

test("opening, switching, and closing the open item change the detail", () => {
  expect(reviewTransitionTypes("/manage/review", "/manage/review/keyset/kat-lich")).toEqual([
    "review-detail",
  ]);
  expect(
    reviewTransitionTypes("/manage/review/keyset/kat-lich", "/manage/review/vendor/NovelKeys"),
  ).toEqual(["review-detail"]);
  expect(reviewTransitionTypes("/manage/review/keyset/kat-lich", "/manage/review/")).toEqual([
    "review-detail",
  ]);
});

test("other navigation has no review transition", () => {
  expect(reviewTransitionTypes("/manage/review/", "/manage/review")).toEqual([]);
  expect(reviewTransitionTypes("/manage", "/manage/review/keyset/kat-lich")).toEqual([]);
  expect(reviewTransitionTypes("/manage/review", "/manage/reviewers")).toEqual([]);
  expect(reviewTransitionTypes("/manage/review/keyset/kat-lich", "/manage")).toEqual([]);
});
