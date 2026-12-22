import * as copy from "./copy";

/** Lowercases a sentence's first letter to follow a comma, leaving acronyms such as "GMK" intact. */
function continueSentence(text: string) {
  const [first = "", second = ""] = text;
  if (second !== second.toLocaleLowerCase("en-GB")) return text;
  return first.toLocaleLowerCase("en-GB") + text.slice(1);
}

/** Prefixes supporting text with "Optional" or "Required", as `useFieldRequirement` shows it. */
export function joinRequirementText(requirementText: string, supportingText?: string) {
  return supportingText
    ? requirementText + copy.requirementSeparator + continueSentence(supportingText)
    : requirementText;
}
