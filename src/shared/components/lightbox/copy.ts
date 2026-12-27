export const close = "Close";
export const openOriginal = "Open original";
export const imageUnavailable = "The image could not be loaded.";
export const loading = "Loading image";
export const previous = "Previous image";
export const next = "Next image";

export function imagePosition(title: string, index: number, count: number) {
  const numbers = new Intl.NumberFormat("en-GB");
  return `${title}, ${numbers.format(index + 1)} of ${numbers.format(count)}`;
}
