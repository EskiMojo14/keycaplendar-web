import type { Keyset } from "#/shared/lib/keysets";

type NamedKeyset = Pick<Keyset, "profile" | "non_default_material" | "colorway">;

/**
 * The keyset's heading text, without its revision. It names the material only
 * when it differs from the profile's default.
 */
export function heading(keyset: NamedKeyset) {
  return [keyset.profile, keyset.non_default_material, keyset.colorway]
    .filter((part) => part !== null)
    .join(" ");
}

/**
 * The keyset's name, as its heading shows it with the revision. Used in
 * labels, image descriptions, URLs and titles.
 */
export function name(keyset: NamedKeyset & Pick<Keyset, "revision">) {
  const text = heading(keyset);
  return keyset.revision === null ? text : `${text} ${keyset.revision}`;
}
