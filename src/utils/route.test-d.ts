import { expectTypeOf, test } from "vite-plus/test";

import type { Tab } from "#/routes/_signed-in/my-sets/-constants";
import type { Route as MySetsRoute } from "#/routes/_signed-in/my-sets/_tabs/$tab";

test("a parsed tab parameter keeps its validated type", () => {
  expectTypeOf<typeof MySetsRoute.types.params.tab>().toEqualTypeOf<Tab>();
});
