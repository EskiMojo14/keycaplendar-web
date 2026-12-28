import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const live = "Live";

export function daysLeft(days: number) {
  return pluralise`${integer.format(days)} ${[days, "day"]} left`;
}
