# Server responses

## Hosting region

Netlify runs server functions in us-east-2 (Ohio), and the plan does not allow
choosing another region. The Supabase project is also in us-east-2, so server
rendering does not cross the Atlantic for each query. Most users are expected to
be in the US, where browser requests to Supabase are also short. Keep the two
in the same region if either moves.

## Server function bundle

Production builds bundle server dependencies into `dist/server`: the `ssr`
option in `vite.config.ts` sets `noExternal: true` when `command` is `build`. A
cold function then reads a few chunks rather than hundreds of files from
`node_modules`, which shortens its first response. The development server
keeps dependencies external, because its module runner cannot evaluate
CommonJS packages.

Keep packages with native binaries or runtime file lookups, such as `sharp`,
in the build's `ssr.external` list. Netlify traces them into the function
package from `node_modules`. Load them with a dynamic `import()` where they are
used, so requests that do not process images do not load them.

## Document caching

`htmlCacheMiddleware` in `src/start.ts` sets caching for HTML documents. A
document is shared at Netlify's CDN only when it is a successful `GET`, sets no
cookies, and was requested without a Supabase session cookie or a pending
snackbar flash. Shared documents use:

- `Cache-Control: public, max-age=0, must-revalidate`, so browsers revalidate.
- `Netlify-CDN-Cache-Control: public, durable, s-maxage=30,
  stale-while-revalidate=86400`. After 30 seconds the CDN still answers with its
  copy for up to a day, and renders a fresh one in the background. The first
  signed-out visitor after a quiet spell can therefore receive a document up to
  a day old. Catalogue queries older than their stale time refetch once the page
  hydrates; crawlers and browsers without JavaScript keep the older content.
- `Netlify-Vary` on the query string and every cookie the document reads:
  preferences, the last seen [update](updates.md#unseen-posts), the snackbar
  flash and the session cookie and its first chunk.

Every other document is `private, no-store`. `withCurrentUser` marks responses
for signed-in users, or requests with a session cookie, as `private, no-store`
itself; the middleware leaves any existing `Cache-Control` untouched. When a
server-rendered document reads a new cookie, add it to the vary list in
`src/shared/lib/html-cache.ts`; preference cookies come from
`preferenceCookieNames`.

Shared collections call `preventSharedCaching()` even when they load, because
the CDN would otherwise keep serving one after its owner stops sharing it.

Vite content-hashes everything in `/assets/`, so `netlify.toml` caches those
files for a year as `immutable`. Generated palette and extended-colour stylesheets
have versioned, deterministic URLs, so they are `immutable` in browsers and kept
for a year in the durable CDN cache. They set `Netlify-Cache-ID`, so deploys
do not invalidate them; a change to their output needs a new URL version. See
[Image palettes](image-palettes.md#palette-stylesheets).

## Complete renders

`renderRouterToStream` streams pending Suspense boundaries to browsers, but
waits for every boundary when `isbot` matches the user agent. The CDN cache key
does not distinguish bots, so a shared document must be complete before its
headers are sent: load its data in route loaders, rather than leaving it to
suspend during the server render. Explore awaits its first results page for
this reason.

A shared document must also not capture a recoverable failure. When a loader
catches a load error and lets the page's boundary retry in the browser, call
`preventSharedCaching()` from `src/shared/lib/html-cache.ts` so the response is
`private, no-store`.

## Server timing

Responses include `Server-Timing` entries for diagnosis:

- `app`: time until the response headers were produced.
- `boot`: on an instance's first request only, the time from Node process start
  until the request reached the app. It excludes any platform time before Node
  starts, such as fetching the function package.
- `supabase`: each server-side Supabase request, described by its path.

Entries recorded after a streamed response has sent its headers are dropped.
Request a document with a bot user agent, such as `curl`, to receive the
complete breakdown.
