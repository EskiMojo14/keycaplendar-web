import * as v from "valibot";

const nonEmptyStringSchema = v.pipe(v.string(), v.minLength(1));
const urlSchema = v.pipe(v.string(), v.url());
const optionalUrlSchema = v.union([v.literal(""), urlSchema]);
const dateSchema = v.pipe(v.string(), v.isoDate());
const optionalDateSchema = v.union([v.literal(""), dateSchema]);
const launchDateSchema = v.union([
  optionalDateSchema,
  v.pipe(v.string(), v.regex(/^\d{4}-(0[1-9]|1[0-2])$/)),
  v.pipe(v.string(), v.regex(/^Q[1-4] \d{4}$/)),
]);

const legacyVendorSchema = v.looseObject({
  id: v.optional(nonEmptyStringSchema),
  name: nonEmptyStringSchema,
  region: nonEmptyStringSchema,
  storeLink: optionalUrlSchema,
  endDate: v.optional(dateSchema),
});

export const legacyKeysetSchema = v.looseObject({
  id: nonEmptyStringSchema,
  alias: nonEmptyStringSchema,
  colorway: nonEmptyStringSchema,
  designer: v.pipe(v.array(nonEmptyStringSchema), v.minLength(1)),
  details: urlSchema,
  gbEnd: optionalDateSchema,
  gbLaunch: launchDateSchema,
  gbMonth: v.boolean(),
  icDate: dateSchema,
  image: urlSchema,
  notes: v.string(),
  profile: nonEmptyStringSchema,
  sales: v.looseObject({
    img: optionalUrlSchema,
    thirdParty: v.boolean(),
  }),
  shipped: v.boolean(),
  vendors: v.array(legacyVendorSchema),
});

export const legacyKeysetsSchema = v.array(legacyKeysetSchema);
export type LegacyKeyset = v.InferOutput<typeof legacyKeysetSchema>;
