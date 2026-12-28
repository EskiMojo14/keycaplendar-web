/** Counts and other whole numbers, such as "1,234". */
export const integer = new Intl.NumberFormat("en-GB");

/** Up to one decimal place, such as "4.5". */
export const decimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

/** Whole percentages of a fraction, such as "46%". */
export const percent = new Intl.NumberFormat("en-GB", {
  style: "percent",
  maximumFractionDigits: 0,
});

/** Percentages of a fraction with up to one decimal place, such as "45.6%". */
export const percentPrecise = new Intl.NumberFormat("en-GB", {
  style: "percent",
  maximumFractionDigits: 1,
});
