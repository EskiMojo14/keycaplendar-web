import * as v from "valibot";

/**
 * A schema for a parameter that can be either a set or an array of the given schema.
 */
export function ensureSetSchema<T extends v.GenericSchema>(schema: T) {
  return v.union([
    v.set(schema),
    v.pipe(
      v.array(schema),
      v.transform((items) => new Set(items)),
    ),
  ]);
}
