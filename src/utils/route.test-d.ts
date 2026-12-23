import { expectTypeOf, test } from "vite-plus/test";

import type { Route as MySetsRoute } from "#/routes/_signed-in/my-sets/$tab";
import type { Tab } from "#/routes/_signed-in/my-sets/-constants";

test("a parsed tab parameter keeps its validated type", () => {
  expectTypeOf<typeof MySetsRoute.types.params.tab>().toEqualTypeOf<Tab>();
});
