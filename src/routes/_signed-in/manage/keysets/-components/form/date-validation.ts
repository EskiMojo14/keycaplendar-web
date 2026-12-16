export const dateDraftClass = "keyset-form__date-draft";

export function reportInvalidDateDraft(form: HTMLFormElement) {
  const controls = form.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >(`.${dateDraftClass} input, .${dateDraftClass} select, .${dateDraftClass} textarea`);
  for (const control of controls) {
    if (control.willValidate && !control.validity.valid) {
      control.reportValidity();
      return true;
    }
  }
  return false;
}
