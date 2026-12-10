import { expect, test } from "vite-plus/test";

import { manageTransitionType } from "./-transitions";

test("Manage transitions follow ancestor relationships", () => {
  expect(manageTransitionType("/manage/", "/manage/users")).toBe("manage-forward");
  expect(manageTransitionType("/manage/keysets/create", "/manage")).toBe("manage-backward");
  expect(manageTransitionType("/manage/keysets", "/manage/keysets/edit/123")).toBe(
    "manage-forward",
  );
});

test("unrelated and sibling paths do not acquire a Manage direction", () => {
  expect(manageTransitionType("/manage/users", "/manage/keysets/create")).toBeUndefined();
  expect(manageTransitionType("/manage/users", "/manage/users/")).toBeUndefined();
  expect(manageTransitionType("/", "/manage/users")).toBeUndefined();
  expect(manageTransitionType("/management", "/management/users")).toBeUndefined();
});
