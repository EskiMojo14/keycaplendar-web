export const fields = {
  profile: "Profile",
  profilePlaceholder: "Select",
  addProfile: "Add profile",
  colorway: "Colourway",
  revision: "Revision",
  revisionExample: "e.g. R2",
  designers: "Designers",
  addDesigner: "Add designer",
  icDate: "IC date",
  details: "Details link",
  thumbnail: "Keyset image",
  salesImage: "Sales image",
  salesImageThirdParty: "Third-party sales image",
  removeSalesImage: "Remove sales image",
  groupBuy: "Group buy",
  gbStart: "Start",
  gbEnd: "End",
  shipping: "Shipping",
  eta: "ETA",
  originalEta: "Original ETA",
  shipped: "Shipped",
  shipDate: "Ship date",
  notes: "Notes",
  supplementalImages: "Supplemental images",
  supplementalImage: "Image",
  addSupplementalImage: "Add image",
  editSupplementalImage: "Edit image",
  deleteSupplementalImage: (name: string) => `Delete ${name}`,
  editNamedSupplementalImage: (name: string) => `Edit ${name}`,
  cancel: "Cancel",
  saveImage: "Save image",
  imagePosition: "Position",
  listings: "Listings",
  vendor: "Vendor",
  regions: "Regions",
  listingUrl: "Listing URL",
  addListing: "Add listing",
  editListing: "Edit listing",
  editNamedListing: (vendor: string) => `Edit listing for ${vendor}`,
  deleteListing: (vendor: string) => `Delete listing for ${vendor}`,
  saveListing: "Save listing",
};
export const required = {
  profile: "Profile is required",
  colorway: "Colourway is required",
  designers: "Select at least one designer",
  icDate: "IC date is required",
  details: "Details link is required",
  thumbnail: "Keyset image is required",
  supplementalImage: "Image is required",
  vendor: "Select a vendor",
};
export const invalid = {
  icDate: "Enter a valid IC date",
  details: "Enter a valid URL",
  thumbnail: "Enter a valid URL",
  supplementalImage: "Enter a valid URL",
  salesImage: "Enter a valid URL",
  gbStart: "Enter a valid GB start date",
  gbEnd: "Enter a valid GB end date",
  eta: "Enter a valid ETA",
  originalEta: "Enter a valid original ETA",
  shipDate: "Enter a valid ship date",
  listingUrl: "Enter a valid URL",
};
export const save = "Save keyset";
export const profilesRefreshError = "Could not refresh profile options.";
export const designersRefreshError = "Could not refresh designer options.";
export const vendorsRefreshError = "Could not refresh vendor options.";
export const regionsRefreshError = "Could not refresh region options.";
export const retry = "Retry";
export const imagePreview = "Keyset image preview";
export const salesImagePreview = "Sales image preview";
export const supplementalImagePreview = "Supplemental image preview";
export const imagePreviewError = "Could not load the image preview.";
