# Snackbars

## Choosing snackbars or inline feedback

**Use snackbars for action outcomes. Use inline feedback when the information
is needed to understand or complete the current task.**

### Use snackbars when

- An action needs confirmation but has no obvious visible result: copying a
  link, for example.
- An action fails while the page remains usable: sharing, saving a favourite
  or signing out.
- A background refetch fails. Keep cached content visible rather than replacing
  it with an error.
- Optional controls fail to load while the main content remains useful, such
  as saved-set controls on keyset details.

### Use inline feedback when

- A field needs correction. Place the error beside the field; use a form-level
  summary when appropriate.
- Essential content cannot load. Show an error state with a recovery action
  rather than an unexplained blank page.
- The message explains an ongoing condition: unavailable functionality,
  missing permissions or an empty state.
- Feedback belongs to a modal. Keep it inside the modal, where it remains
  accessible.

### Use a banner when

- An important condition needs the user's attention until they act on it or it
  resolves, and it is not tied to one field, region or modal. See
  [Banners](banners.md#when-to-use-a-banner).

### Shared rules

- Don't add a snackbar when the result is already clear from the interface.
- Don't report normal cancellation as an error.
- Avoid announcing the same failure both inline and in a snackbar.
- Make snackbars containing **Retry** or **Undo** persistent and dismissible.
  Clear error notifications when the problem resolves or their owner unmounts;
  report failed retries again.
- Preserve cached content and unsaved edits, but don't invent successful or
  empty data after a failure.
- Use clear, actionable copy; log unexpected technical failures separately.
- Announce feedback accessibly without moving focus into a snackbar.

## Using snackbars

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
dispatch(
  showSnackbar({
    message: "Couldn't save changes.",
    showCloseButton: true,
    sound: "error",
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

Copy controls use [`useCopyText`](../src/shared/hooks/use-copy-text.ts), which
dismisses the previous copy's message before showing the next, so outdated
confirmations don't queue up. Deleting a collection likewise replaces the messages
about earlier deletions, so Undo always applies to the latest one.

Each message plays a [sound](sounds.md) once, when it is first shown. `sound`
defaults to `"notification"`; use `"error"` for failures or `"none"` when
another sound already provides feedback. `flashSnackbar`
accepts the same option.

Actions are callbacks stored in per-store listener middleware, not Redux state;
actioning a message removes only that message and invokes its callback once.
Callbacks are discarded when their message is dismissed or the queue is
cleared. Actioning a dismissed action message leaves the remaining queue and
its callbacks unchanged.

Empty or whitespace-only messages and action labels throw `TypeError`.
Non-finite durations or values outside the inclusive 4000–10000 millisecond
range throw `RangeError`. Rejected additions leave existing messages and
their callbacks unchanged.

## Background refetches

Keep the last loaded content, including an empty result, visible while a
background refetch runs. Do not show a reloading indicator, except for Search's
compact indicator in the search input. If the refetch fails, show a persistent,
dismissible error snackbar with a retry action rather
than replacing the content or adding an inline error. Dismiss the notification
when the error clears or its owner unmounts, and report a subsequent failed
retry again. Initial loading and failures of essential content still use their
usual loading and error boundaries.

Search, My Sets and keyset details share
[`useFetchErrorSnackbar`](<../src/routes/(keysets)/-components/use-fetch-error-snackbar.ts>)
for this lifecycle. To report the background refetches of a single query, pass it to
`useRefetchErrorSnackbar` from the same file.

Saved-set status on keyset details also uses a retryable snackbar for initial
failures, keeping sharing and seed-colour actions available while saved-set
controls cannot be loaded.

## Authentication errors

Failed sign-in startup and sign-out attempts show persistent, dismissible
snackbars. The sign-in button becomes available for retry; diagnostic details
are logged rather than exposed in the message. Sign-out preserves the Supabase
SDK's local-session behavior: this device is signed out even if the subsequent
server-side revocation request fails.
Signing out or switching accounts clears the queue, as messages can name the
previous account's private data and their actions are for that account.
Callback failures remain inline on the sign-in page, where the error and retry
option need to stay visible after navigation. Keep field-specific validation
errors inline rather than moving them into snackbars.

## Server rendering and redirects

For a message dispatched during server-side route loading, pass
`serialize: true` to `showSnackbar`. It will be included in the router's
dehydrated state and queued on the client after hydration. Serializable
messages cannot have actions.

For a full HTTP redirect, use `flashSnackbar` in server-only code before
returning or throwing the redirect:

```ts
import { redirect } from "@tanstack/react-router";

import { flashSnackbar } from "#/shared/lib/snackbar/flash";

// Inside a server handler, after the operation succeeds:
const destination = "/live";
flashSnackbar(destination, { message: "Changes saved." });
throw redirect({ href: destination, reloadDocument: true });
```

Use the final same-origin destination's pathname and query string. Messages for
the same destination are queued in order; messages for other destinations remain
pending. The destination must be loaded as a document: client-side navigation
does not consume the cookie. When already navigating entirely on the client,
dispatch `showSnackbar` instead. Do not set flash messages from speculative
loads or prefetches.

Flash messages use an HttpOnly, SameSite=Lax cookie, marked Secure on HTTPS,
that expires after 60 seconds. They support the usual message, duration, and
close-button options but not actions. The encoded queue is limited to 3800
bytes; exceeding the limit throws instead of dropping messages. The destination
response clears consumed messages and is marked `private, no-store`. Malformed
cookies are logged and cleared. Do not put sensitive data in a flash message or
use it as proof of a successful operation: cookie contents are client-controlled.

The server skips known prefetch and prerender requests and requests with a
non-navigation Fetch Metadata mode. Clients that omit those headers cannot be
distinguished reliably from document navigation. Cookie-based consumption is
also best-effort: concurrent requests can read the same cookie before either
response clears it, and concurrent cookie writes can overwrite each other.
Use durable server-side storage when strict delivery guarantees are required.

The inverse-surface colors, 48px minimum height, body-medium type, action and
optional close button follow [Material Design 3 snackbar guidance](https://m3.material.io/components/snackbar/specs)
and the [Kyra Labs web reference](https://github.com/kyra-labs/m3exp-web/tree/main/packages/m3e-css/src/snackbar.css).
The app's squircle corners are retained, and snackbars reset density to `medium`
so alerts are never denser. Below 905px, the snackbar appears above
the navigation and FAB with at least 16px of space at each side. From 905px
upward, it fits its content between 344px and 600px and aligns to the content
start beside the navigation rail.
On mobile, snackbars move out of the way as a FAB appears and return as it
disappears, retaining clearance through its exit.
It truncates messages that exceed the available height rather than scrolling.
Action labels are limited to two lines; keep them concise and make important
information and actions available elsewhere.
Snackbars reveal upward from their bottom edge as their content rises and fades
in, then fade out on dismissal. Reduced-motion preferences remove the animations.
The next queued message appears after the previous exit finishes.

The queue and lifecycle adapt the
[upstream snackbar approach](https://github.com/EskiMojo14/eskimojo/tree/bb4776b4d2060e4dfebc57dc79dc37899b6cce3e/src/shared/components/snackbar).
