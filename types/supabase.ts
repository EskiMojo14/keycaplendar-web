import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database as GeneratedDatabase } from "./supabase.gen";

export * from "./supabase.gen";

export type Database = GeneratedDatabase & {
  // The generator omits this metadata; to-many spreads require PostgREST 13+.
  __InternalSupabase: { PostgrestVersion: "13" };
};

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
