import type { ExtendedColor } from "#/shared/constants/colors";
import type { Keyset } from "#/shared/lib/keysets";

export const statusColors: Record<NonNullable<Keyset["status"]>, ExtendedColor> = {
  canceled: "red",
  closed: "blue-grey",
  future: "green",
  ongoing: "blue",
  ic: "purple",
};
