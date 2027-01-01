import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/-copy";

/** An optional two-letter country code, saved in capitals or as `null` when empty. */
export const countryCodeSchema = v.pipe(
  v.string(),
  v.trim(),
  v.regex(/^(?:[A-Za-z]{2})?$/, copy.countryInvalid),
  v.toUpperCase(),
  v.transform((country) => country || null),
);
