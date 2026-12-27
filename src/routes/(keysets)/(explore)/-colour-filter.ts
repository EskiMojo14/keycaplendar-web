import * as v from "valibot";

export const colourValueSchema = v.pipe(
  v.string(),
  v.parseJson(),
  v.tuple([v.pipe(v.string(), v.nonEmpty()), v.pipe(v.string(), v.nonEmpty())]),
);

/** Whether sets have at least one selected colour, all of them, or none of them. */
export type ColourMatch = "some" | "every" | "exclude";
