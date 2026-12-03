export const carouselRole = "carousel";
export const itemRole = "slide";
export const previous = "Previous item";
export const next = "Next item";
export const empty = "There are no items to show.";

export function position(index: number, count: number) {
  const numbers = new Intl.NumberFormat("en-GB");
  return `${numbers.format(index + 1)} of ${numbers.format(count)}`;
}

export function itemPosition(label: string, index: number, count: number) {
  return `${label}, ${position(index, count)}`;
}
