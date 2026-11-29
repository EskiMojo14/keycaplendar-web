# Snackbars

The application shell mounts `SnackbarHost` once. Dispatch `showSnackbar` from
the router's Redux store or a component's `useAppDispatch`:

```tsx
dispatch(showSnackbar("Changes saved."));
dispatch(
  showSnackbar({
    message: "Item removed.",
    action: { label: "Undo", onClick: restoreItem },
  }),
);
```

Messages are queued and shown one at a time. Plain messages last five seconds;
action messages persist by default. `duration` accepts 4000–10000 milliseconds
or `null` for a persistent message. Persistent messages always have a dismiss
button; use `showCloseButton: true` to add one to a timed message. Timers pause
while the message is hovered or focused, the tab is hidden, or a native modal
dialog is open. Dismiss an individual queued message with
`snackbarDismissed(id)` or clear the queue with `snackbarsCleared()`.

Actions are callbacks stored in per-store listener middleware, not Redux state;
they are discarded when the message is dismissed or cleared. Use snackbars for
brief, noncritical feedback and keep important information and actions available
elsewhere. Do not rely on them for messages within a modal dialog.

The inverse-surface colors, 48px minimum height, body-medium type, action and
optional close button follow [Material Design 3 snackbar guidance](https://m3.material.io/components/snackbar/specs)
and the [Kyra Labs web reference](https://github.com/kyra-labs/m3exp-web/tree/main/packages/m3e-css/src/snackbar.css).
The app's beveled corners are retained. Below 905px, the snackbar appears above
the navigation and FAB with at least 16px of space at each side. From 905px
upward, it fits its content between 344px and 600px and aligns to the content
start beside the navigation rail.
It truncates content that exceeds the available height rather than scrolling;
keep important information and actions available elsewhere.
Snackbars reveal upward from their bottom edge as their content rises and fades
in, then fade out on dismissal. Reduced-motion preferences remove the animations.
The next queued message appears after the previous exit finishes.

The queue and lifecycle adapt the
[upstream snackbar approach](https://github.com/EskiMojo14/eskimojo/tree/bb4776b4d2060e4dfebc57dc79dc37899b6cce3e/src/shared/components/snackbar).
