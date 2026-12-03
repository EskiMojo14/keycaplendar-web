type ValidatingControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function focusFirstInvalid(control: ValidatingControl, target: HTMLElement | null) {
  const first =
    control.form &&
    [...control.form.elements].find((element) => {
      return (
        "willValidate" in element && element.willValidate === true && element.matches(":invalid")
      );
    });
  if (!control.form || first === control) target?.focus();
}
