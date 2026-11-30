# Route metadata

Routes generate document heads with `tanstack-meta` through the shared
`pageMetadata` helper in `src/shared/lib/metadata`. It keeps document titles,
descriptions, Open Graph, and Twitter summary metadata consistent. Page titles
receive the ` | Keycaplendar` suffix; the root uses the application name alone.

Keep titles and descriptions in the owning route's copy module. Tabbed routes
select metadata using their validated tab parameter. The explore route uses
calendar metadata for both `/` and `/calendar`.

```ts
head: ({ params: { tab } }) => pageMetadata(copy.metadata[tab]),
```

The root provides fallback metadata and retains its encoding, viewport,
text-scaling, favicon, font, and stylesheet entries. Always return both
generated `meta` and `links`. Routes with additional head entries must merge
them with the generated arrays, as the root and explore routes do.

Sign-in and all My Sets tabs set `noIndex: true`. The pathless signed-in layout
does not represent a separate page and inherits metadata from its child.
The authentication callback is a server-only redirect endpoint, not an HTML
page, so it does not generate a document head.

All pages share the 512px PNG logo for Open Graph and Twitter cards. Its
absolute URL uses the page origin, without the page path or search parameters.

Canonical URLs are omitted until a verified public site origin is configured. Do not derive
canonical URLs from arbitrary request hosts or include authentication search
parameters in metadata.
