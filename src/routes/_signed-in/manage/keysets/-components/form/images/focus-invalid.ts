/**
 * Focuses the first image that can't be saved, if there is one. The dialog only accepts valid
 * images, so this is for stored ones, such as an imported URL without a scheme.
 */
export function focusInvalidImage(form: HTMLFormElement) {
  const button = form.querySelector<HTMLElement>("[data-invalid-image]");
  button?.focus();
  return button !== null;
}
