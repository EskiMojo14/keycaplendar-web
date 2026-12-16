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

export const supplementalImageSchema = v.union(
  [
    v.pipe(requiredString(copy.required.supplementalImage), v.url(copy.invalid.supplementalImage)),
    v.file(),
  ],
  copy.required.supplementalImage,
);

export const listingSchema = v.pipe(
  v.object({
    listing_id: v.optional(v.number()),
    vendor_name: requiredString(copy.required.vendor),
    regions: v.nullable(v.array(v.string())),
    url: v.pipe(optionalString, v.nullable(v.pipe(v.string(), v.url(copy.invalid.listingUrl)))),
    gb_end: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.gbEnd))),
    eta: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.eta))),
    eta_precision: v.nullable(v.picklist(["day", "month", "quarter", "year"])),
    ship_date: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.shipDate))),
    ship_date_precision: v.nullable(v.picklist(["day", "month", "quarter", "year"])),
  }),
  v.transform((listing) => ({
    ...listing,
    regions: listing.regions?.length ? listing.regions : null,
    eta_precision: listing.eta === null ? null : listing.eta_precision,
    ship_date_precision: listing.ship_date === null ? null : listing.ship_date_precision,
  })),
);

export const keysetFormSchema = v.pipe(
  v.object({
    profile: requiredString(copy.required.profile),
    colorway: requiredString(copy.required.colorway),
    revision: optionalString,
    designers: v.pipe(v.array(v.string()), v.nonEmpty(copy.required.designers)),
    ic_date: v.pipe(requiredString(copy.required.icDate), v.isoDate(copy.invalid.icDate)),
    details: v.pipe(requiredString(copy.required.details), v.url(copy.invalid.details)),
    // Formisch uses the last union option's empty value; start with File selected.
    thumbnail: v.union(
      [v.pipe(requiredString(copy.required.thumbnail), v.url(copy.invalid.thumbnail)), v.file()],
      copy.required.thumbnail,
    ),
    supplemental_images: v.optional(v.array(supplementalImageSchema), []),
    listings: v.optional(v.array(listingSchema), []),
    sales_graph: v.optional(
      v.nullable(
        v.union([
          v.pipe(
            v.string(),
            v.trim(),
            v.transform((value) => value || null),
            v.nullable(v.pipe(v.string(), v.url(copy.invalid.salesImage))),
          ),
          v.file(),
        ]),
      ),
      null,
    ),
    sales_graph_third_party: v.optional(v.nullable(v.boolean()), null),
    gb_launch: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.gbStart))),
    gb_launch_precision: v.picklist(["day", "month", "quarter", "year"]),
    gb_end: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.gbEnd))),
    eta: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.eta))),
    eta_precision: v.picklist(["day", "month", "quarter", "year"]),
    original_eta: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.originalEta))),
    original_eta_precision: v.picklist(["day", "month", "quarter", "year"]),
    shipped: v.nullable(v.boolean()),
    ship_date: v.nullable(v.pipe(v.string(), v.isoDate(copy.invalid.shipDate))),
    ship_date_precision: v.picklist(["day", "month", "quarter", "year"]),
    // Markdown indentation and trailing spaces can be significant.
    notes: v.pipe(
      v.nullable(v.string()),
      v.transform((value) => (value?.trim() ? value : null)),
    ),
  }),
  v.transform((input) => ({
    ...input,
    eta_precision: input.eta === null ? null : input.eta_precision,
    original_eta_precision: input.original_eta === null ? null : input.original_eta_precision,
    ship_date_precision: input.ship_date === null ? null : input.ship_date_precision,
  })),
);
