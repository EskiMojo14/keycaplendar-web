import { useFieldRequirements } from "./context";
import * as copy from "./copy";
import { joinRequirementText } from "./requirement-text";

export interface FieldRequirementOptions {
  required: boolean;
  supportingText?: string;
}

export interface FieldRequirement {
  showAsterisk: boolean;
  supportingText: string | undefined;
}

/** Resolves a field's asterisk and supporting text from the surrounding marking. */
export function useFieldRequirement({
  required: fieldRequired,
  supportingText,
}: FieldRequirementOptions): FieldRequirement {
  const { marking, required = fieldRequired } = useFieldRequirements();
  let requirementText: string | undefined;
  if (marking === "optional" && !required) requirementText = copy.optional;
  else if (marking === "required" && required) requirementText = copy.required;
  return {
    showAsterisk: marking === "asterisk" && required,
    supportingText: requirementText
      ? joinRequirementText(requirementText, supportingText)
      : supportingText,
  };
}
