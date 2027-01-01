interface ImmutableStylesheetOptions {
  /**
   * Netlify cache ID for this stylesheet family and URL version, such as `palettes-v4`. It keeps
   * cached responses across deploys and doubles as the cache tag to purge them by.
   */
  cacheId: string;
}

/**
 * Serves deterministic generated CSS with a versioned URL. Browsers keep it for a year, and so
 * does Netlify's durable cache. Edge caches are per location and short-lived, so without the
 * durable cache most requests would still regenerate the stylesheet in a function.
 *
 * The cache ID opts the response out of Netlify's per-deploy invalidation: the URL version already
 * changes whenever the generated output does, so an unchanged deploy need not regenerate it.
 */
export function immutableStylesheetResponse(css: string, { cacheId }: ImmutableStylesheetOptions) {
  return new Response(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=31536000, immutable",
      "Netlify-Cache-ID": cacheId,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** The response to a stylesheet URL that isn't canonical, cached briefly. */
export const missingStylesheetResponse = () =>
  new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
