import * as v from "valibot";

import { Constants } from "#types/supabase";

import * as copy from "./-components/form/copy";
import { formatMegabytes, imageUploadLimits, type UploadedImageKind } from "./-image-limits";

export const keysetFormId = "keyset-editor-form";
export const seedColourSchema = v.pipe(v.string(), v.hexColor(), v.length(7), v.toLowerCase());

const decimalAmount = /^\d+(?:\.\d+)?$/;
const webLink = /^https?:\/\//i;

interface GroupBuyDates {
  gb_launch: string | null;
  gb_launch_precision: "day" | "month" | "quarter" | "year";
  gb_end: string | null;
}

function isGroupBuyDateOrderValid({ gb_launch, gb_launch_precision, gb_end }: GroupBuyDates) {
  if (gb_launch === null || gb_end === null) return true;
  let start = gb_launch;
  if (gb_launch_precision === "year") start = `${gb_launch.slice(0, 4)}-01-01`;
  if (gb_launch_precision === "quarter") {
    const month = Math.floor((Number(gb_launch.slice(5, 7)) - 1) / 3) * 3 + 1;
    start = `${gb_launch.slice(0, 4)}-${String(month).padStart(2, "0")}-01`;
  }
  if (gb_launch_precision === "month") start = `${gb_launch.slice(0, 7)}-01`;
  return start <= gb_end;
}

interface ListingIdentity {
  listing_id?: number;
  draft_id?: string;
}

export function listingReference(listing: ListingIdentity) {
  if (listing.listing_id !== undefined) return `saved:${listing.listing_id}`;
  if (listing.draft_id) return `draft:${listing.draft_id}`;
  throw new Error("Listing has no identity.");
}

const requiredString = <TMessage extends v.ErrorMessage<v.MinLengthIssue<string, 1>>>(
  message: TMessage,
) => v.pipe(v.string(), v.trim(), v.minLength(1, message));

// coerces empty strings to null for optional fields
const optionalString = v.pipe(
  v.nullable(v.pipe(v.string(), v.trim())),
  v.transform((value) => value || null),
);

const imageFile = (kind: UploadedImageKind) =>
  v.pipe(
    v.file(),
    v.maxSize(
      imageUploadLimits[kind],
      copy.imageTooLarge(formatMegabytes(imageUploadLimits[kind])),
    ),
  );

// Formisch uses the last union option's empty value; start with File selected.
export const thumbnailSchema = v.union(
  [
    v.pipe(requiredString(copy.required.thumbnail), v.url(copy.invalid.thumbnail)),
    imageFile("thumbnail"),
  ],
  copy.required.thumbnail,
);

const listedImage = (kind: UploadedImageKind) =>
  v.union(
    [v.pipe(requiredString(copy.required.image), v.url(copy.invalid.image)), imageFile(kind)],
    copy.required.image,
  );

export const supplementalImageSchema = listedImage("supplementalImage");

export const salesImageFileSchema = listedImage("salesGraph");

const salesImageSchema = v.object({
  /** The saved image, or `undefined` for one added since. */
  id: v.optional(v.number()),
  image: salesImageFileSchema,
  third_party: v.boolean(),
});

export const listingSchema = v.pipe(
  v.object({
    listing_id: v.optional(v.number()),
    draft_id: v.optional(v.string()),
    vendor_name: requiredString(copy.required.vendor),
    regions: v.nullable(v.array(v.string())),
    url: v.pipe(
      optionalString,
      v.nullable(
        v.pipe(
          v.string(),
          v.url(copy.invalid.listingUrl),
          v.regex(webLink, copy.invalid.listingUrl),
        ),
      ),
    ),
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

export const kitPriceSchema = v.object({
  id: v.optional(v.number()),
  listing_ref: v.nullable(v.string()),
  name: requiredString(copy.required.kitName),
  amount: v.pipe(
    v.union([v.number(), v.string()]),
    v.check(
      (value) => typeof value === "number" || value.trim().length > 0,
      copy.required.kitAmount,
    ),
    v.check(
      (value) => typeof value === "number" || decimalAmount.test(value.trim()),
      copy.invalid.kitAmount,
    ),
    v.transform((value) => (typeof value === "number" ? value : Number(value.trim()))),
    v.finite(copy.invalid.kitAmount),
    v.minValue(0, copy.invalid.kitAmount),
  ),
  currency: v.pipe(
    requiredString(copy.required.kitCurrency),
    v.toUpperCase(),
    v.regex(/^[A-Z]{3}$/, copy.invalid.kitCurrency),
  ),
});

const keysetFormFields = v.object({
  profile: requiredString(copy.required.profile),
  colorway: requiredString(copy.required.colorway),
  revision: optionalString,
  manufacturer: v.optional(optionalString, null),
  material: v.optional(optionalString, null),
  sculpt: v.optional(optionalString, null),
  designers: v.pipe(v.array(v.string()), v.nonEmpty(copy.required.designers)),
  ic_date: v.pipe(requiredString(copy.required.icDate), v.isoDate(copy.invalid.icDate)),
  details: v.pipe(
    requiredString(copy.required.details),
    v.url(copy.invalid.details),
    v.regex(webLink, copy.invalid.details),
  ),
  thumbnail: thumbnailSchema,
  seed_color: v.optional(v.nullable(seedColourSchema), null),
  supplemental_images: v.optional(v.array(supplementalImageSchema), []),
  keyset_colors: v.optional(
    v.array(
      v.object({
        system_name: v.string(),
        color_code: v.string(),
        is_primary: v.boolean(),
        is_accent: v.boolean(),
      }),
    ),
    [],
  ),
  listings: v.optional(v.array(listingSchema), []),
  kit_prices: v.optional(v.array(kitPriceSchema), []),
  sales_images: v.optional(v.array(salesImageSchema), []),
  status_override: v.optional(v.nullable(v.picklist(Constants.public.Enums.keyset_status)), null),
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
});

export const keysetFormSchema = v.pipe(
  keysetFormFields,
  v.forward(
    v.partialCheck(
      [["gb_launch"], ["gb_launch_precision"], ["gb_end"]],
      isGroupBuyDateOrderValid,
      copy.invalid.gbDateOrder,
    ),
    ["gb_end"],
  ),
  v.transform((input) => ({
    ...input,
    eta_precision: input.eta === null ? null : input.eta_precision,
    original_eta_precision: input.original_eta === null ? null : input.original_eta_precision,
    ship_date_precision: input.ship_date === null ? null : input.ship_date_precision,
  })),
);

export const keysetSaveFields = v.pipe(
  v.object({
    ...v.omit(keysetFormFields, ["thumbnail", "supplemental_images"]).entries,
    // The image files are sent separately, in the same order.
    sales_images: v.array(v.omit(salesImageSchema, ["image"])),
    sculpt: v.nullable(v.pipe(v.string(), v.trim(), v.nonEmpty())),
    eta_precision: v.nullable(keysetFormFields.entries.eta_precision),
    original_eta_precision: v.nullable(keysetFormFields.entries.original_eta_precision),
    ship_date_precision: v.nullable(keysetFormFields.entries.ship_date_precision),
  }),
  v.forward(
    v.partialCheck(
      [["gb_launch"], ["gb_launch_precision"], ["gb_end"]],
      isGroupBuyDateOrderValid,
      copy.invalid.gbDateOrder,
    ),
    ["gb_end"],
  ),
);

export type KeysetFormOutput = v.InferOutput<typeof keysetFormSchema>;
