import { expect, test } from "vite-plus/test";

import { canEditKeysets, type Account } from "./account";

test.each([
  { roles: ["editor"], canEdit: true },
  { roles: ["admin"], canEdit: true },
  { roles: ["designer"], canEdit: false },
  { roles: [], canEdit: false },
] as const)("catalogue editing reflects roles $roles", ({ roles, canEdit }) => {
  const account: Account = {
    id: "alex",
    name: "Alex",
    metadata: { avatar_color: "blue-grey" },
    roles: new Set(roles),
  };
  expect(canEditKeysets(account)).toBe(canEdit);
});

test("signed-out visitors cannot edit the catalogue", () => {
  expect(canEditKeysets(null)).toBe(false);
});
