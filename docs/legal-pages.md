# Legal pages

The privacy policy at `/privacy` and the terms of service at `/terms` are linked
from the [site footer](../src/shared/components/footer/index.tsx) on every page.

Their text is MDX in `src/routes/(legal)/-content/`. The app bar shows each
page's title as its `h1`, so start the text's own headings at `h2`. The MDX has
no frontmatter: titles and descriptions are in `src/routes/(legal)/-copy.ts`.

Both pages are placeholders, and set `noIndex` so search engines leave them out.
When adding the real text, remove `noIndex` from that page's route.
