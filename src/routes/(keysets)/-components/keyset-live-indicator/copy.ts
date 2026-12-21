import { pluralise } from "#/utils";

export const live = "Live";

export function daysLeft(days: number) {
  return pluralise`${days.toLocaleString("en-GB")} ${[days, "day"]} left`;
}
