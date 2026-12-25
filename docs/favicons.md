# Favicons

The root route declares favicon links in `head.links`, so they are available in
server-rendered HTML on every route. Assets live in `public/` and use root-relative
URLs; nested routes do not need separate copies.

- `logo.svg` is the preferred scalable icon, declared as `image/svg+xml` with
  `sizes="any"`.
- `logo192.png` and `logo512.png` provide PNG alternatives with their actual sizes.
- `favicon.ico` supplies 16, 32, 48, 64, 128, and 256px icons for older clients,
  including clients that look for `/favicon.ico` automatically.
- `logo192.png` also supplies the separate `apple-touch-icon` used for iOS
  home-screen bookmarks.

Keep the SVG after the raster `rel="icon"` links. Browsers choose the most
appropriate supported format and size, using the last link when candidates are
equally appropriate. This favors SVG without requiring JavaScript, but browsers
ultimately control selection; the links are alternatives, not a strict
download-error fallback chain.

The app bar's wordmark does not load `logo.svg`, which is over 100 kB because of
its embedded images. It uses a small WebP rendered from it. After changing
`logo.svg`, regenerate the WebP with `vp run generate-artwork`.

When replacing assets, keep their paths, MIME types, and declared sizes aligned.
No web-app manifest or installation behavior is configured by these links.

Reference: [MDN icon link selection](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel#icon).
