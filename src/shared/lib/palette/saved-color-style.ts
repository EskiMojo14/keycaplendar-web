import { rootRouteId } from "@tanstack/react-router";
import * as v from "valibot";

import { colorStylePreference } from "#/shared/constants/preferences";
import type { ColorStylePreference } from "#/shared/constants/preferences";

const rootDataSchema = v.object({
  preferences: v.object({ colorStyle: colorStylePreference.schema }),
});

/**
 * The saved colour style, for a route's `head`. Heads run again whenever the root route reloads its
 * preferences, so loaders can return seeds and leave the style to the head.
 */
export function savedColorStyle(
  matches: ReadonlyArray<{ routeId: string; loaderData?: unknown }>,
): ColorStylePreference {
  const root = matches.find(({ routeId }) => routeId === rootRouteId);
  const result = v.safeParse(rootDataSchema, root?.loaderData);
  return result.success ? result.output.preferences.colorStyle : colorStylePreference.defaultValue;
}
