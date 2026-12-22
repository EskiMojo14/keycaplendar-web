# Banners

A banner shows one prominent, succinct message below the top app bar, with
actions to address or dismiss it. Banners sit between snackbars and dialogs:
more prominent than a snackbar and never timed out, but nonmodal, so the page
stays usable.

MD3 has no banner component. This one adapts the
[Material Design 2 banner](https://m2.material.io/components/banners) to MD3
tokens and the app's shapes.

## When to use a banner

Use a banner for an important condition the user should address, when it is
not tied to a single field or modal and remains relevant until they act or the
condition resolves. For example:

- An admin reset the user's profile, and they may want to edit it.
- A feature is unavailable for a while, such as planned read-only maintenance.

Prefer a [snackbar](snackbars.md#choosing-snackbars-or-inline-feedback) for the
outcome of an action the user just took, and for background refetch failures
while cached content stays useful. Prefer inline feedback for field errors,
essential-content failures, and conditions belonging to one region of a page.
Use a dialog only when the user must decide before continuing.

Show only one banner at a time; the host queues the rest. Keep messages to two
or three lines.

## Using banners

The application shell mounts `BannerHost` once, between the top app bar and the
main content. Dispatch `showBanner` from a component's `useAppDispatch` or the
router's Redux store. It returns the banner's ID:

```tsx
const id = dispatch(
  showBanner({
    message: copy.resetNotice.message,
    icon: "account_circle",
    actions: [
      { label: copy.resetNotice.dismiss, onClick: acknowledgeReset },
      { label: copy.resetNotice.edit, onClick: openProfile },
    ],
  }),
);

// When the condition resolves or the owner unmounts:
dispatch(bannerRemoved(id));
```

A banner has one or two low-emphasis text buttons, in reading order with the
primary action last. Choosing any button removes the banner and then runs its
optional `onClick`, so a button such as "Continue as a guest" can resolve the
banner as well as "Dismiss" can. Without `actions`, a banner shows a single
"Dismiss" button.

Banners have no timeout. They leave the queue when:

- the user chooses a button (`bannerActioned`), which runs only that button's
  callback;
- their owner removes them (`bannerRemoved`), which runs no callback; or
- the queue is cleared (`bannersCleared`), which discards every callback.

Remove a banner when its condition resolves or its owner unmounts, so it never
outlives the state it describes. Callbacks are kept in listener middleware, not
Redux state, as for snackbars. Empty or whitespace-only messages and labels
throw `TypeError`.

`icon` accepts any Material Symbol name. The banner renders it dynamically, so
register the name in [the symbol registry](../vite/known-symbols.ts) unless
another registered source already includes it. Use `tone: "error"` for
failures; it changes only the icon backdrop colour. Each banner plays a
[sound](sounds.md) once when shown: `sound` defaults to `"notification"`, and
also accepts `"error"` or `"none"`.

Banners are queued on the client and render only after hydration. They are not
serialized from server rendering.

## Design

Banners are full-width strips directly below the top app bar, including its
tabs, on the app bar's `surface` colour with an `outline-variant` divider below.
Their content aligns with the main content column at every breakpoint,
including wide browsing layouts. A full-width strip, rather than an inset card,
keeps them distinct from snackbars.

- **Phones and small tablets**: the banner scrolls away with the content, as in
  MD2.
- **Large tablets and wider**: the banner stays beneath the app bar while the
  content scrolls, and follows the app bar's scrolled container colour.
  `BannerHost` sets `--banner-block-size` on the layout's scroller, which adds
  it to the scroll padding so focused elements are not hidden behind it.

In every layout:

- An optional 40px icon sits on a full-shape backdrop: `secondary-container`,
  or `error-container` for the error tone.
- The message uses body-medium. One or two text buttons follow it, 8px apart
  and at least 8px from the end edge, with the primary action last.
- On phones and small tablets, the buttons share the message's row only when
  a single line and the buttons fit with 36px between them. Otherwise they wrap
  12px below the message, aligned to the end. Keep messages to two lines.
- On large tablets and wider, the buttons stay beside the message, aligned to
  its last line and at least 90px from it. Keep messages to three lines.
- An icon is 16px from the top and leaves 16px before the message on narrower
  layouts, or 24px on wider ones.
- Spacing follows the
  [MD2 banner specs](https://m2.material.io/components/banners#specs), adjusted
  for MD3's 40px text buttons: one-line banners are about 56px tall, or 72px
  with an icon.
- Banners expand into place while fading in, and collapse while fading out,
  using emphasized easing. Reduced-motion preferences remove both animations.

## Accessibility

Each banner is a region labelled "Announcement". Its message is announced
politely with `ariaNotify`, or a live region where that is unavailable. Showing
a banner never moves focus. If focus is inside a banner when it leaves, focus
returns to the element focused before it, or to the main content.
