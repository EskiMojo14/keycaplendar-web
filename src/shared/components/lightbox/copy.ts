import { integer } from "#/shared/lib/intl/numbers";

export const close = "Close";
export const openOriginal = "Open original";
export const imageUnavailable = "The image could not be loaded.";
export const loading = "Loading image";
export const previous = "Previous image";
export const next = "Next image";

export function imagePosition(title: string, index: number, count: number) {
  return `${title}, ${integer.format(index + 1)} of ${integer.format(count)}`;
}
