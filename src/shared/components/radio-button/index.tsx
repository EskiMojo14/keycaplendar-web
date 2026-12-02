import { SelectionControl } from "#/shared/components/selection-control";
import type { SelectionControlProps } from "#/shared/components/selection-control";

export type RadioButtonProps = SelectionControlProps & {
  /** Use the same name for all options in a group and a distinct value for each. */
  name: string;
  value: string | number;
};

export function RadioButton(props: RadioButtonProps) {
  return <SelectionControl {...props} type="radio" />;
}
