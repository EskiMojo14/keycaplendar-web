/** Ignores case and accents. */
export const baseCollator = new Intl.Collator("en-GB", { sensitivity: "base" });

/** Ignores case and accents, and sorts "Set 2" before "Set 10". */
export const naturalCollator = new Intl.Collator("en-GB", { numeric: true, sensitivity: "base" });
