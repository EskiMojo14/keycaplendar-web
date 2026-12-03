export const date = "Date";
export const day = "Day";
export const requiredIndicator = " *";
export const precisionLabel = (label: string) => `${label} precision`;

export const precisions = [
  { value: "day", label: day, shortLabel: "D" },
  { value: "month", label: "Month", shortLabel: "M" },
  { value: "quarter", label: "Quarter", shortLabel: "Q" },
  { value: "year", label: "Year", shortLabel: "Y" },
] as const;
