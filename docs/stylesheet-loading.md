# Stylesheet loading

Prefer explicit stylesheet URL imports and `head.links` for application CSS.
This is a convention for making stylesheet dependencies explicit, not a
requirement to prevent a flash of unstyled content (FOUC). In a production
test, a static side-effect import in the sign-in route was emitted as a
stylesheet link in the server-rendered head. Delaying that stylesheet by 2
seconds delayed first paint until after its response, so the test did not
reproduce FOUC. This result is limited to static imports in the production
build; development and dynamically loaded CSS were not tested.

## Shared styles

Add reusable component styles to the
[global stylesheet](../src/shared/styles/index.css) using CSS `@import`:

```css
@import "#/shared/components/buttons/button/index.css";
```

Keep the stylesheet beside the component, but do not import it from the
component module. The [root route](../src/routes/__root.tsx) imports the global
stylesheet as a URL and declares it in `head.links`, so the server-rendered
document includes a stylesheet link.

The global stylesheet requests `image-rendering: smooth` for HTML and SVG
images. Browsers without support ignore the declaration and retain their default
scaling; no blur or sharpening filters are applied.

## Route-specific styles

For styles needed only by one route, import the stylesheet URL in the owning
route and add a stylesheet entry to its `head.links`:

```tsx
import { createFileRoute } from "@tanstack/react-router";

import routeCss from "./index.css?url";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "stylesheet", href: routeCss }],
  }),
  component: HomePage,
});

function HomePage() {
  return <main>Home</main>;
}
```

Use the actual route path and stylesheet location. Preserve any existing
metadata and links when adding the stylesheet. The root route's `HeadContent`
renders the route's link; do not inject it from an effect.

## Stories and tests

Styles used only by stories or tests are exempt. They may use side-effect
imports, including global styles loaded by Storybook's preview:

```tsx
import "./index.stories.css";
```

Keep demo and test styles out of the application stylesheet. This exception
does not apply to a component's production styles merely because a story also
uses the component.

## Styles added after loading

Adding a stylesheet that contains `@layer` to a loaded page makes the browser
restyle the page and lay out all its text again. Other added styles cost far
less. React Aria adds one when its first pressable control mounts, unless an
element with its ID exists, so `PressableStyle` renders that stylesheet in the
document's head. After upgrading `react-aria`, check that the ID and rules in
`src/shared/components/pressable-style.tsx` still match its `usePress`.
