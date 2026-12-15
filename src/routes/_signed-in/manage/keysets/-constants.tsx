import * as v from "valibot";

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
  profile: requiredString("Profile is required"),
  colorway: requiredString("Colourway is required"),
  revision: optionalString,
});
