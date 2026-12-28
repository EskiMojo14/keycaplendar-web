import { conjunction } from "#/shared/lib/intl/lists";

export function formatKeysetDesigners(designers: ReadonlyArray<string>) {
  return designers.length ? conjunction.format(designers) : null;
}
