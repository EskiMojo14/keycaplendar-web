import { noop, type QueryClient } from "@tanstack/react-query";

import type { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import { keysetPalette } from "#/shared/lib/keysets";
import { getQueryDataForRender } from "#/shared/lib/query";

import resultsStyles from "#/routes/(keysets)/-components/keyset-results/index.css?url";

interface LoadKeysetResultsOptions {
  queryClient: QueryClient;
  options: ReturnType<typeof keysetResultsOptions>;
  preload: boolean;
}

/**
 * Loads a route's first page of results during server rendering, returning the palettes it uses.
 * In the browser, only intent preloads start the query.
 */
export async function loadKeysetResults({
  queryClient,
  options,
  preload,
}: LoadKeysetResultsOptions) {
  // Navigations adopt in-flight preloads, so browser loads must not wait for results.
  // The results boundary shows its loading indicator instead of keeping the previous page visible.
  if (typeof window !== "undefined" && preload) {
    void queryClient.infiniteQuery({ ...options, staleTime: "static" }).catch(noop);
  }
  const keysets =
    typeof window !== "undefined"
      ? getQueryDataForRender(queryClient, options.queryKey)
      : await queryClient.infiniteQuery({ ...options, staleTime: "static" }).catch(noop);
  const palettes = new Set(
    keysets?.pages.flatMap((page) =>
      page.entries.flatMap(({ keyset }) => {
        const palette = keysetPalette(keyset);
        return palette ? [palette.href] : [];
      }),
    ),
  );
  return [...palettes];
}

/** Head links for the results' own styles and the palettes of the first page. */
export function keysetResultsLinks(palettes: ReadonlyArray<string> = []) {
  return [
    { rel: "stylesheet", href: resultsStyles },
    ...palettes.map((href) => ({ rel: "stylesheet", href, precedence: "palette" })),
  ];
}
