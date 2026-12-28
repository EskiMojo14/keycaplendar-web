import { pluralise } from "#/utils";
import type { Database } from "#types/supabase";

const profileDefaultHelp = (value: string | null | undefined) =>
  value
    ? `Uses the profile default (${value}) when blank.`
    : "Uses the profile default when blank.";

export const fields = {
  profile: "Profile",
  profilePlaceholder: "Select",
  addProfile: "Create profile",
  colorway: "Colourway",
  revision: "Revision",
  revisionExample: "e.g. R2",
  manufacturer: "Manufacturer",
  addManufacturer: "Create manufacturer",
  material: "Material",
  addMaterial: "Create material",
  sculpt: "Sculpt",
  profileDefaultHelp,
  sculptHelp: (value: string | null | undefined) => `${profileDefaultHelp(value)} e.g. 0-1-2-3-4-5`,
  designers: "Designers",
  addDesigner: "Create designer",
  icDate: "IC date",
  details: "Details link",
  thumbnail: "Keyset image",
  seedColour: "Image theme colour",
  seedColourHelp: "An assigned primary colour takes precedence over this image colour.",
  seedColourNone: "No suitable theme colours were found in this image.",
  seedColourLoading: "Finding image colours",
  seedColourError: "Could not find image colours. Try again.",
  seedColourSaved: (colour: string) => `Saved colour ${colour}`,
  salesImage: "Sales image",
  salesImageThirdParty: "Third-party sales image",
  removeSalesImage: "Remove sales image",
  groupBuy: "Group buy",
  statusOverride: "Status override",
  automaticStatus: "Automatic",
  statusOverrideHelp: "Automatic status is based on group-buy dates.",
  gbStart: "Start",
  gbEnd: "End",
  shipping: "Shipping",
  eta: "ETA",
  originalEta: "Original ETA",
  shippingStatus: "Shipping status",
  unknownShipping: "Unknown",
  notShipped: "Not shipped",
  shipped: "Shipped",
  shipDate: "Ship date",
  notes: "Notes",
  supplementalImages: "Supplemental images",
  supplementalImage: "Image",
  addSupplementalImage: "Add image",
  editSupplementalImage: "Edit image",
  deleteSupplementalImage: (name: string) => `Delete ${name}`,
  editNamedSupplementalImage: (name: string) => `Edit ${name}`,
  moreSupplementalImageActions: (name: string) => `More actions for ${name}`,
  moveSupplementalImageUp: "Move up",
  moveSupplementalImageDown: "Move down",
  cancel: "Cancel",
  saveImage: "Save image",
  colours: "Colours",
  colour: "Colour",
  addColour: "Add colour",
  createColour: "Create colour",
  addColourSystem: "Create colour system",
  removeColour: (system: string, colour: string) => `Remove ${system} ${colour}`,
  primaryColour: "Primary colour",
  accentColour: "Accent colour",
  noPaletteColour: "None",
  paletteColourHelp: "Only colours with a hex value can be selected.",
  listings: "Listings",
  vendor: "Vendor",
  regions: "Regions",
  listingUrl: "Listing URL",
  addListing: "Add listing",
  addVendor: "Create vendor",
  addRegion: "Create region",
  editListing: "Edit listing",
  editNamedListing: (vendor: string) => `Edit listing for ${vendor}`,
  deleteListing: (vendor: string) => `Delete listing for ${vendor}`,
  saveListing: "Save listing",
  kitPrices: "Kit prices",
  kitName: "Kit name",
  kitAmount: "Amount",
  kitCurrency: "Currency",
  kitCurrencyExample: "e.g. GBP",
  listing: "Listing",
  addKitPrice: "Add kit price",
  editKitPrice: "Edit kit price",
  saveKitPrice: "Save kit price",
  editNamedKitPrice: (name: string) => `Edit price for ${name}`,
  deleteKitPrice: (name: string) => `Delete price for ${name}`,
};
export const statusLabels = {
  ic: "Interest check",
  future: "Future",
  ongoing: "Live",
  closed: "Closed",
  canceled: "Cancelled",
} satisfies Record<Database["public"]["Enums"]["keyset_status"], string>;
export const required = {
  profile: "Profile is required",
  colorway: "Colourway is required",
  designers: "Select at least one designer",
  icDate: "IC date is required",
  details: "Details link is required",
  thumbnail: "Keyset image is required",
  supplementalImage: "Image is required",
  vendor: "Select a vendor",
  kitName: "Enter a kit name",
  kitAmount: "Enter an amount",
  kitCurrency: "Enter a currency",
};
export const invalid = {
  icDate: "Enter a valid IC date",
  details: "Enter a valid URL",
  thumbnail: "Enter a valid URL",
  supplementalImage: "Enter a valid URL",
  salesImage: "Enter a valid URL",
  gbStart: "Enter a valid GB start date",
  gbEnd: "Enter a valid GB end date",
  gbDateOrder: "The end date must not be before the start date.",
  eta: "Enter a valid ETA",
  originalEta: "Enter a valid original ETA",
  shipDate: "Enter a valid ship date",
  listingUrl: "Enter a valid URL",
  kitAmount: "Enter a valid non-negative amount",
  kitCurrency: "Enter a three-letter currency code",
};
export const imageTooLarge = (limit: string) => `Choose an image up to ${limit}.`;
export const imagesTooLarge = (limit: string) =>
  `New images can total up to ${limit} per save. Remove some, then add them in a later save.`;
const regionList = new Intl.ListFormat("en-US", { style: "long", type: "conjunction" });
export const missingRegions = (names: ReadonlyArray<string>) =>
  pluralise`${regionList.format(names)} no longer ${[names.length, "exists", "exist"]}. Remove ${[names.length, "it", "them"]} to save the keyset.`;
export const duplicateKitPrice =
  "A price for this kit and currency already exists for this listing.";
export const listingPriceConflict =
  "Remove or change the conflicting unlinked kit price before deleting this listing.";
export const save = "Save keyset";
export const historyToolbar = "Edit history";
export const undo = "Undo";
export const redo = "Redo";
export const historyError = "Could not update edit history.";
export const profilesRefreshError = "Could not refresh profile options.";
export const manufacturersRefreshError = "Could not refresh manufacturer options.";
export const materialsRefreshError = "Could not refresh material options.";
export const designersRefreshError = "Could not refresh designer options.";
export const vendorsRefreshError = "Could not refresh vendor options.";
export const coloursRefreshError = "Could not refresh colour options.";
export const colourSystemsRefreshError = "Could not refresh colour systems.";
export const regionsRefreshError = "Could not refresh region options.";
export const retry = "Retry";
export const imagePreview = "Keyset image preview";
export const thumbnailCropPreview = "The saved image will use this centre crop (16:9).";
export const salesImagePreview = "Sales image preview";
export const supplementalImagePreview = "Supplemental image preview";
export const imagePreviewError = "Could not load the image preview.";
