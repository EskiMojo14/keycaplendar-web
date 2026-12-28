import { linkOptions } from "@tanstack/react-router";

import {
  keysetOccurrence,
  type KeysetGridEntry,
} from "#/routes/(keysets)/-components/keyset-group";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import type { KeysetResultsKey } from "#/routes/(keysets)/-result-queries";

export type ResultDirection = "previous" | "next";

export interface ResultLink {
  direction: ResultDirection;
  entry: KeysetGridEntry;
  resultsKey: KeysetResultsKey;
  /** The results page's location, which the return transition matches. */
  locationKey: string | undefined;
}

/** Opens a neighbouring result in place of the current one. */
export function resultLinkOptions({ direction, entry, resultsKey, locationKey }: ResultLink) {
  return linkOptions({
    to: "/keysets/$id/{-$displayName}",
    params: { id: entry.keyset.id, displayName: keysetNameCopy.name(entry.keyset) },
    state: {
      keysetDetailOrigin: { occurrence: keysetOccurrence(entry), locationKey },
      keysetResults: resultsKey,
    },
    // Back returns to the results in one step.
    replace: true,
    viewTransition: { types: [`keyset-${direction}`] },
  });
}
