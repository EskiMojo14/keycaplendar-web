import { expectTypeOf, test } from "vite-plus/test";

import type { Route as StatisticsRoute } from "#/routes/statistics/$tab";
import type { Tab } from "#/routes/statistics/-constants";

test("statistics route exposes its validated tab type", () => {
  expectTypeOf<typeof StatisticsRoute.types.params.tab>().toEqualTypeOf<Tab>();
});
