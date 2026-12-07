import type { Enums } from "#types/supabase.gen";

export const statusLabels: Record<Enums<"keyset_status">, string> = {
  ic: "Interest check",
  future: "Coming soon",
  ongoing: "Live",
  closed: "Closed",
  canceled: "Cancelled",
};

export const shipped = "Shipped";

export function thumbnailAlt(name: string) {
  return `${name} keycaps`;
}

export function unavailableThumbnail(name: string) {
  return `${name}: image unavailable`;
}
