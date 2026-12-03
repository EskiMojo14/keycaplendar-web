import * as v from "valibot";

const keysetIdsSchema = v.array(v.pipe(v.string(), v.minLength(1)));

export const legacyUserSchema = v.object({
  bought: v.optional(keysetIdsSchema),
  favorites: v.optional(keysetIdsSchema),
  hidden: v.optional(keysetIdsSchema),
});

export type LegacyUser = v.InferOutput<typeof legacyUserSchema>;
