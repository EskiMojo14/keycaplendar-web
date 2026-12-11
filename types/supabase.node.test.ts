import { expectTypeOf, test } from "vite-plus/test";

import type { FunctionArgs, FunctionReturn, Json } from "./supabase";

test("function returns preserve their complete types and schema", () => {
  expectTypeOf<FunctionReturn<"designer_management_list">>().toEqualTypeOf<
    Array<{ can_delete: boolean; created_at: string; keyset_count: number; username: string }>
  >();
  expectTypeOf<FunctionReturn<"is_last_admin">>().toEqualTypeOf<boolean>();
  expectTypeOf<FunctionReturn<"grant_editor">>().toEqualTypeOf<undefined>();
  expectTypeOf<FunctionReturn<{ schema: "graphql_public" }, "graphql">>().toEqualTypeOf<Json>();

  // @ts-expect-error Function names must belong to the selected schema.
  expectTypeOf<FunctionReturn<"graphql">>().toBeNever();
  // @ts-expect-error Public functions are not in the GraphQL schema.
  expectTypeOf<FunctionReturn<{ schema: "graphql_public" }, "is_last_admin">>().toBeNever();
});

test("function arguments retain required and optional fields and schema", () => {
  expectTypeOf<FunctionArgs<"admin_set_user_admin">>().toEqualTypeOf<{
    p_is_admin: boolean;
    p_user_id: string;
  }>();
  expectTypeOf<FunctionArgs<{ schema: "graphql_public" }, "graphql">>().toEqualTypeOf<{
    extensions?: Json;
    operationName?: string;
    query?: string;
    variables?: Json;
  }>();

  // @ts-expect-error Function names must belong to the selected schema.
  expectTypeOf<FunctionArgs<"graphql">>().toBeNever();
});
