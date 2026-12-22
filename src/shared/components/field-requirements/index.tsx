import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { FieldRequirementsContext, useFieldRequirements } from "./context";
import type { RequirementMarking } from "./context";
import * as copy from "./copy";
import { useFieldRequirement } from "./use-field-requirement";

export type { RequirementMarking } from "./context";

const keyBem = BEMHelper("required-fields-key");

export interface FieldRequirementsProps {
  marking: RequirementMarking;
  children: ReactNode;
}

/** Sets how the fields inside a form mark whether they are required. */
export function FieldRequirements({ marking, children }: FieldRequirementsProps) {
  return <FieldRequirementsContext value={{ marking }}>{children}</FieldRequirementsContext>;
}

export interface FieldRequirementScopeProps {
  required: boolean;
  children: ReactNode;
}

/**
 * Marks every field inside a composite from the composite's own requirement, rather than
 * each inner field's, which may change as the user types.
 */
export function FieldRequirementScope({ required, children }: FieldRequirementScopeProps) {
  const { marking } = useFieldRequirements();
  return (
    <FieldRequirementsContext value={{ marking, required }}>{children}</FieldRequirementsContext>
  );
}

export interface UnmarkedFieldsProps {
  children: ReactNode;
}

/**
 * Leaves a composite's helper fields, such as a picker dialog's inputs, unmarked, so the
 * surrounding form's marking applies only to the composite itself.
 */
export function UnmarkedFields({ children }: UnmarkedFieldsProps) {
  return (
    <FieldRequirementsContext value={{ marking: "asterisk", required: false }}>
      {children}
    </FieldRequirementsContext>
  );
}

export function RequiredIndicator({ required }: { required: boolean }) {
  const { showAsterisk } = useFieldRequirement({ required });
  return showAsterisk ? <span aria-hidden="true">{copy.requiredIndicator}</span> : null;
}

export type RequiredFieldsKeyProps = Omit<ComponentPropsWithRef<"p">, "children">;

/** Explains the asterisk at the top of a form that marks required fields with one. */
export function RequiredFieldsKey({ className, ...props }: RequiredFieldsKeyProps) {
  return (
    <p {...props} {...keyBem({ extra: className ?? "" })}>
      {copy.requiredKey}
    </p>
  );
}
