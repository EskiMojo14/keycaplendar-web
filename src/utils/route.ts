import { notFound } from "@tanstack/react-router";
import * as v from "valibot";

export function parseParams<TSchema extends v.GenericSchema>(schema: TSchema) {
  return function (value: unknown): v.InferOutput<TSchema> {
    const { success, output, issues } = v.safeParse(schema, value);
    if (!success) {
      throw notFound({ data: issues });
    }
    return output;
  };
}

export function defaultTab<TSchema extends v.GenericSchema<string>>(
  schema: TSchema,
  value: unknown,
  defaultValue: v.InferOutput<TSchema>,
): v.InferOutput<TSchema> {
  const { success, output } = v.safeParse(schema, value);
  return success ? output : defaultValue;
}
