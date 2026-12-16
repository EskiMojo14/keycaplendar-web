# Server responses

## Document caching

`htmlCacheMiddleware` in `src/start.ts` sets caching for HTML documents. A
document is shared at Netlify's CDN only when it is a successful `GET`, sets no
cookies, and was requested without a Supabase session cookie or a pending
snackbar flash. Shared documents use:

- `Cache-Control: public, max-age=0, must-revalidate`, so browsers revalidate.
- `Netlify-CDN-Cache-Control: public, durable, s-maxage=30,
  stale-while-revalidate=30`, so catalogue edits reach signed-out visitors
  within about a minute.
- `Netlify-Vary` on the query string and every cookie the document reads:
  preferences, the snackbar flash and the session cookie and its first chunk.

Every other document is `private, no-store`. `withCurrentUser` marks responses
for signed-in users, or requests with a session cookie, as `private, no-store`
itself; the middleware leaves any existing `Cache-Control` untouched. When a
server-rendered document reads a new cookie, add it to the vary list in
`src/shared/lib/html-cache.ts`; preference cookies come from
`preferenceCookieNames`.

Vite content-hashes everything in `/assets/`, so `netlify.toml` caches those
files for a year as `immutable`.

## Streaming

Explore starts its results query during the server render without awaiting
it. The document head and shell stream first, so the browser loads styles,
scripts and fonts while the query runs; the results boundary shows its loading
indicator until the streamed results replace it. Streamed result cards link
their palette stylesheets in the body, and React's reveal script waits for
them, so cards do not appear without their palette.

Bots receive the complete document instead of a stream, as
`renderRouterToStream` waits for every boundary when `isbot` matches the user
agent. Client navigation still awaits the query in the loader, so tab
transitions animate between complete results.

## Server timing

Responses include `Server-Timing` entries for diagnosis:

- `app`: time until the response headers were produced.
- `supabase`: each server-side Supabase request, described by its path.

A streamed document sends its headers before the results query finishes, so
its header omits that request. Request a document with a bot user agent, such
as `curl`, to receive the complete timing breakdown.
