import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const loading = "Loading sets…";
export const error = "Sets could not be loaded";
export const refreshError = "Sets could not be updated. Showing the last loaded sets.";
export const retry = "Retry";

export function summary(count: number, field: string, order: string) {
  const formattedCount = integer.format(count);
  return pluralise`${formattedCount} ${[count, "set"]} · Sorted by ${field}, ${order}`;
}
