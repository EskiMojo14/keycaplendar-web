import { expectTypeOf, test } from "vite-plus/test";

import type { DatabaseClient } from "./database";

test("database queries require tagged templates", () => {
  expectTypeOf<Parameters<DatabaseClient["sql"]>[0]>().toEqualTypeOf<TemplateStringsArray>();
  expectTypeOf<string>().not.toExtend<Parameters<DatabaseClient["sql"]>[0]>();
  expectTypeOf<"query">().not.toExtend<keyof DatabaseClient>();
});
