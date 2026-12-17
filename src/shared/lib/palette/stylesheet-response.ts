/**
 * Serves deterministic generated CSS with a versioned URL. Browsers keep it for a year, and so
 * does Netlify's durable cache. Edge caches are per location and short-lived, so without the
 * durable cache most requests would still regenerate the stylesheet in a function.
 */
export function immutableStylesheetResponse(css: string) {
  return new Response(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
