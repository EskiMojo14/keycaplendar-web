import { createOptionalContext } from "required-react-context";

/**
 * How a form marks which fields are required.
 *
 * - `asterisk`: required fields show an asterisk; pair with `RequiredFieldsKey`.
 * - `optional`: no asterisks; optional fields show "Optional" supporting text.
 * - `required`: no asterisks; required fields show "Required" supporting text.
 */
export type RequirementMarking = "asterisk" | "optional" | "required";

export interface FieldRequirementsValue {
  marking: RequirementMarking;
  /** Set by composites so inner fields are marked from the composite's own requirement. */
  required?: boolean;
}

export const { FieldRequirementsContext, useFieldRequirements } =
  createOptionalContext<FieldRequirementsValue>({ marking: "asterisk" }).with({
    name: "fieldRequirements",
  });
