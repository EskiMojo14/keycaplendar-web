import type { Enums } from "#types/supabase.gen";

export const statusLabels: Record<Enums<"keyset_status">, string> = {
  ic: "Interest check",
  future: "Upcoming group buy",
  ongoing: "Group buy live",
  closed: "Group buy closed",
  canceled: "Cancelled",
};

export const shipped = "Shipped";
export const imageUnavailable = "Image unavailable";

export function thumbnailAlt(name: string) {
  return `${name} keycaps`;
}

export function unavailableThumbnail(name: string) {
  return `${name}: image unavailable`;
}
