import { expect, test } from "vite-plus/test";

import { updateTransitionType } from "./-transitions";

test("opening a post and returning to the list share a transition", () => {
  expect(updateTransitionType("/updates", "/updates/welcome")).toBe("update-post");
  expect(updateTransitionType("/updates/welcome/", "/updates/")).toBe("update-post");
});

test("other navigation keeps the ordinary transition", () => {
  expect(updateTransitionType("/", "/updates")).toBeUndefined();
  expect(updateTransitionType("/updates/welcome", "/")).toBeUndefined();
  expect(updateTransitionType("/updates/welcome", "/updates/another")).toBeUndefined();
});
