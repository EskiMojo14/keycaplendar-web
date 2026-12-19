import type { Keyset } from "#/shared/lib/keysets";

/**
 * The keyset's heading text, without its revision. It names the material only
 * when it differs from the profile's default.
 */
export function heading(keyset: Pick<Keyset, "profile" | "non_default_material" | "colorway">) {
  return [keyset.profile, keyset.non_default_material, keyset.colorway]
    .filter((part) => part !== null)
    .join(" ");
}

/** The heading's accessible name, with the revision. */
export function headingName(
  keyset: Pick<Keyset, "profile" | "non_default_material" | "colorway" | "revision">,
) {
  return withRevision(heading(keyset), keyset.revision);
}

/** The keyset's name, used in URLs, titles and image descriptions. */
export function name(keyset: Pick<Keyset, "profile" | "colorway" | "revision">) {
  return withRevision(`${keyset.profile} ${keyset.colorway}`, keyset.revision);
}

function withRevision(text: string, revision: string | null) {
  return revision === null ? text : `${text} ${revision}`;
}
