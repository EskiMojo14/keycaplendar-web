import * as v from "valibot";
import { expect, test } from "vite-plus/test";

import { legacyUserSchema } from "./legacy-user-schema.ts";

test("keeps the optional keyset lists and discards unrelated user data", () => {
  const result = v.parse(legacyUserSchema, {
    bought: ["set-1"],
    favorites: ["set-2"],
    hidden: [],
    settings: { theme: "dark" },
  });

  expect(result).toEqual({ bought: ["set-1"], favorites: ["set-2"], hidden: [] });
  expect(v.parse(legacyUserSchema, {})).toEqual({});
});

test("rejects malformed keyset lists", () => {
  expect(v.safeParse(legacyUserSchema, { bought: [""] }).success).toBe(false);
  expect(v.safeParse(legacyUserSchema, { favorites: "set-1" }).success).toBe(false);
});
