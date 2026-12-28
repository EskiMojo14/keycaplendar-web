import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const title = "Updates";

export const description = "News and release notes from KeycapLendar.";

export const empty = "No updates yet";

/** `null` is for visitors who haven't seen any updates, so have nothing to count from. */
export const unseen = (count: number | null) =>
  count === null ? "New updates" : pluralise`${integer.format(count)} new ${[count, "update"]}`;

export const back = "Back to Updates";
