import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database as GeneratedDatabase } from "./supabase.gen";
import type { Overwrite } from "./util";

export * from "./supabase.gen";

type GeneratedPublicDatabase = GeneratedDatabase["public"];

// These views calculate status with COALESCE and exhaustive CASE expressions, but generated types mark it nullable.
type WithNonNullableStatus<Row extends { status: unknown }> = Overwrite<
  Row,
  { status: NonNullable<Row["status"]> }
>;

type PublicDatabase = Overwrite<
  GeneratedPublicDatabase,
  {
    Functions: Overwrite<
      GeneratedPublicDatabase["Functions"],
      {
        keyset_results: Overwrite<
          GeneratedPublicDatabase["Functions"]["keyset_results"],
          {
            Returns: Array<
              WithNonNullableStatus<
                GeneratedPublicDatabase["Functions"]["keyset_results"]["Returns"][number]
              >
            >;
          }
        >;
        search_keysets: Overwrite<
          GeneratedPublicDatabase["Functions"]["search_keysets"],
          {
            Returns: Array<
              WithNonNullableStatus<
                GeneratedPublicDatabase["Functions"]["search_keysets"]["Returns"][number]
              >
            >;
          }
        >;
      }
    >;
    Views: Overwrite<
      GeneratedPublicDatabase["Views"],
      {
        keyset_result_entries: Overwrite<
          GeneratedPublicDatabase["Views"]["keyset_result_entries"],
          {
            Row: WithNonNullableStatus<
              GeneratedPublicDatabase["Views"]["keyset_result_entries"]["Row"]
            >;
          }
        >;
        keysets_with_status: Overwrite<
          GeneratedPublicDatabase["Views"]["keysets_with_status"],
          {
            Row: WithNonNullableStatus<
              GeneratedPublicDatabase["Views"]["keysets_with_status"]["Row"]
            >;
          }
        >;
      }
    >;
  }
>;

export type Database = Overwrite<
  GeneratedDatabase,
  {
    public: PublicDatabase;
    // The generator omits this metadata; to-many spreads require PostgREST 13+.
    __InternalSupabase: { PostgrestVersion: "13" };
  }
>;

type DatabaseSchemas = Omit<Database, "__InternalSupabase">;
type FunctionReference =
  | keyof DatabaseSchemas["public"]["Functions"]
  | { schema: keyof DatabaseSchemas };
type FunctionName<Reference extends FunctionReference> = Reference extends {
  schema: keyof DatabaseSchemas;
}
  ? keyof DatabaseSchemas[Reference["schema"]]["Functions"]
  : never;

type FunctionDefinition<
  Reference extends FunctionReference,
  Name extends FunctionName<Reference>,
> = Reference extends { schema: keyof DatabaseSchemas }
  ? DatabaseSchemas[Reference["schema"]]["Functions"][Name]
  : Reference extends keyof DatabaseSchemas["public"]["Functions"]
    ? DatabaseSchemas["public"]["Functions"][Reference]
    : never;

export type FunctionReturn<
  Reference extends FunctionReference,
  Name extends FunctionName<Reference> = never,
> = FunctionDefinition<Reference, Name> extends { Returns: infer Result } ? Result : never;

export type FunctionArgs<
  Reference extends FunctionReference,
  Name extends FunctionName<Reference> = never,
> = FunctionDefinition<Reference, Name> extends { Args: infer Args } ? Args : never;

export type AppSupabaseClient = SupabaseClient<Database>;
