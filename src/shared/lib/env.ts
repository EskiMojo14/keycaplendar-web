import { createServerOnlyFn, createMiddleware } from "@tanstack/react-start";
import * as v from "valibot";

function parseEnv<T extends v.GenericSchema>(
  schema: T,
  // Keep these as static property accesses so Vite can inline them in the client bundle.
  env: { [K in keyof v.InferInput<T>]: unknown },
) {
  return v.parse(schema, env);
}

// variables shared between client and server
export const sharedEnv = parseEnv(
  v.object({
    VITE_SUPABASE_URL: v.string(),
    VITE_SUPABASE_PUBLISHABLE_KEY: v.string(),
    VITE_E2E: v.optional(v.pipe(v.picklist(["true", "false"]), v.parseBoolean()), "false"),
  }),
  {
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_E2E: import.meta.env.VITE_E2E,
  },
);

const serverEnvSchema = v.object({
  SUPABASE_SECRET_KEY: v.string(),
});
export type ServerEnv = v.InferOutput<typeof serverEnvSchema>;

let serverEnv: ServerEnv | undefined;

// enforced server-only environment variables
export const getServerEnv = createServerOnlyFn(
  () =>
    (serverEnv ??= parseEnv(serverEnvSchema, {
      SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    })),
);

export const withServerEnv = createMiddleware().server(({ next }) =>
  next({
    context: {
      serverEnv: getServerEnv(),
    },
  }),
);
