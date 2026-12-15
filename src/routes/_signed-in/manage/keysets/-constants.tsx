import * as v from "valibot";

import * as copy from "./-components/form/copy";

export const keysetFormId = "keyset-editor-form";

const requiredString = <TMessage extends v.ErrorMessage<v.MinLengthIssue<string, 1>>>(
  message: TMessage,
) => v.pipe(v.string(), v.trim(), v.minLength(1, message));

// coerces empty strings to null for optional fields
const optionalString = v.pipe(
  v.nullable(v.pipe(v.string(), v.trim())),
  v.transform((value) => value || null),
);

export const keysetFormSchema = v.object({
  profile: requiredString(copy.required.profile),
  colorway: requiredString(copy.required.colorway),
  revision: optionalString,
  designers: v.pipe(v.array(v.string()), v.nonEmpty(copy.required.designers)),
  ic_date: v.pipe(requiredString(copy.required.icDate), v.isoDate(copy.invalid.icDate)),
  details: v.pipe(requiredString(copy.required.details), v.url(copy.invalid.details)),
  gb_launch: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.gbStart))),
  gb_launch_precision: v.picklist(["day", "month", "quarter", "year"]),
  gb_end: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.gbEnd))),
  // Markdown indentation and trailing spaces can be significant.
  notes: v.pipe(
    v.nullable(v.string()),
    v.transform((value) => (value?.trim() ? value : null)),
  ),
});
