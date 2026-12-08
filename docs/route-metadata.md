# Route metadata

Routes generate document heads with `tanstack-meta` through the shared
`pageMetadata` helper in `src/shared/lib/metadata`. It keeps document titles,
descriptions, Open Graph, and Twitter summary metadata consistent. Page titles
receive the ` | Keycaplendar` suffix; the root uses the application name alone.

Keep titles and descriptions in the owning route's copy module. Tabbed routes
select metadata using their validated tab parameter. The explore route uses
calendar metadata for both `/` and `/calendar`.

```ts
head: ({ params: { tab } }) =>
  pageMetadata({ ...copy.metadata[tab], canonicalPath: `/statistics/${tab}` }),
```

The root provides fallback metadata and retains its encoding, viewport,
text-scaling, favicon, font, and stylesheet entries. Its `color-scheme` meta
tag uses the persisted theme from the root loader. The system preference and
missing loader data both produce `light dark`; explicit themes use `light` or
`dark`. The document's `data-theme` attribute still applies optimistic theme
changes through CSS.

Always return both generated `meta` and `links`. Routes with additional head
entries must merge them with the generated arrays, as the root and explore
routes do.

Sign-in, all My Sets tabs, and the editor's `/create` and `/edit/$id` pages set
`noIndex: true`. The pathless signed-in and editor layouts
do not represent separate pages and inherit metadata from their children.
The authentication callback is a server-only redirect endpoint, not an HTML
page, so it does not generate a document head. Likewise, palette stylesheets
under `/palettes/v1/` and `/extended-colors/v1/` are server-only CSS responses.

Canonical links, Open Graph page URLs, and the shared 512px PNG social image
resolve against `https://keycaplendar.eskimojo.dev`, independent of the request
host. Twitter's `twitter:url` is emitted alongside Open Graph's URL. Each page
supplies its own canonical path without search parameters or fragments.
`/calendar` uses `/` as its canonical path. The root fallback omits a canonical
path so it doesn't add a second canonical link to child pages.
