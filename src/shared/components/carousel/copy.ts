import { integer } from "#/shared/lib/intl/numbers";

export const carouselRole = "carousel";
export const itemRole = "slide";
export const previous = "Previous item";
export const next = "Next item";
export const empty = "There are no items to show.";

export function position(index: number, count: number) {
  return `${integer.format(index + 1)} of ${integer.format(count)}`;
}

export function itemPosition(label: string, index: number, count: number) {
  return `${label}, ${position(index, count)}`;
}
