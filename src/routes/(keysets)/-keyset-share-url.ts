import { applicationOrigin } from "#/shared/lib/metadata";

/** The canonical link to a keyset's detail page, for sharing outside the application. */
export function keysetShareUrl(id: string, name: string) {
  return new URL(
    `/keysets/${encodeURIComponent(id)}/${encodeURIComponent(name)}`,
    applicationOrigin,
  ).href;
}
