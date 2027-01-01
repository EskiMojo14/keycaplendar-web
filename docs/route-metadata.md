# Route metadata

Routes generate document heads with `tanstack-meta` through the shared
`pageMetadata` helper in `src/shared/lib/metadata`. It keeps document titles,
descriptions, Open Graph, and Twitter summary metadata consistent. Page titles
receive the ` | KeycapLendar` suffix; the root uses the application name alone.

Keep titles and descriptions in the owning route's copy module. Tabbed routes
with a tab parameter select metadata using it; routes with a file per tab,
such as Statistics, give each tab its own head. The explore route uses
calendar metadata for both `/` and `/calendar`.

```ts
head: () =>
  pageMetadata({ ...copy.metadata.summary, canonicalPath: "/statistics/summary" }),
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

Sign-in, all My Sets tabs, own and shared collections, Manage, Users, and the editor's
`/manage/keysets/create` and `/manage/keysets/edit/$id` pages set
`noIndex: true`. The [legal pages](legal-pages.md) set it while they are
placeholders. Layouts without page heads inherit metadata from their children.
The authentication callback is a server-only redirect endpoint, not an HTML
page, so it does not generate a document head. Likewise, palette stylesheets
under `/palettes/v3/`, `/extended-colors/v1/`, and `/harmonized-colors/v1/` are
server-only CSS responses.

Canonical links, Open Graph page URLs, and the shared 512px PNG social image
resolve against `https://keycaplendar.eskimojo.dev`, independent of the request
host. Twitter's `twitter:url` is emitted alongside Open Graph's URL. Each page
supplies its own canonical path without search parameters or fragments.
`/calendar` uses `/` as its canonical path. The root fallback omits a canonical
path so it doesn't add a second canonical link to child pages.

Keyset detail URLs use `/keysets/$id/{-$displayName}`. The optional final segment
is the keyset's name as its heading shows it: the profile, a material that
differs from the profile's default, the colourway and the recorded revision,
encoded as a single path parameter (for example, `SA Pulse r3` or
`MT3 PBT Susuwatari`).
Revisions are complete labels stored as text and displayed verbatim, preserving
styles such as `r3.10`, `V3.1` and `MK II`.
The segment never participates in catalogue queries or identifies a different keyset:
the ID remains the sole lookup and query-cache key. Cards include their current
name in links; legacy ID-only links remain valid.

Each load revalidates details by ID, including when revisiting a cached keyset,
and replaces a missing or outdated name with the loaded name.
The replacement preserves search parameters, fragments
and navigation state without adding a Back entry. Canonical and social page URLs
include the loaded name, never an unverified name supplied in the URL.
Page titles include the recorded revision too.

The **Open page** links on cards and detail headings instead use the keyset's
stored external `details` URL. They open a new tab and do not change the
application's detail route or canonical URL.

The detail toolbar shares this canonical URL without search parameters or
fragments. It shows **Share** when native sharing is supported, otherwise
**Copy link**, with a snackbar confirming a successful clipboard write.
Cancelling native sharing is not an error; failed sharing or copying produces
an error snackbar, and the action remains available to retry.
