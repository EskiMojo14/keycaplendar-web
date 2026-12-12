import type { Keyset } from "#/shared/lib/keysets";

export function thumbnailAlt(name: string) {
  return `${name} keycaps`;
}

export function unavailableThumbnail(name: string) {
  return `${name}: image unavailable`;
}

export const openPage = "Open page";

export const statusLabels: Record<
  NonNullable<Keyset["status"]>,
  { icon: string; canFill?: boolean; label: string }
> = {
  canceled: { icon: "cancel", label: "Cancelled" },
  closed: { icon: "check_circle", label: "Closed" },
  future: { icon: "schedule", label: "Future" },
  ongoing: { icon: "release_alert", label: "Live" },
  ic: { icon: "forum", label: "Interest check" },
};
