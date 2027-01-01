# Dialogs

Use the controlled native `Dialog` for modal workflows. It opens through
`showModal()`, so browsers provide modal semantics, focus containment, focus
restoration, Escape handling, and top-layer rendering. Dialogs default to
`closedby="any"`; choose `"closerequest"` for Escape-only dismissal or `"none"`
when the user must take an explicit action.

## Nested dialogs

Never open a dialog from inside another. This includes `useConfirm`
confirmations, the lightbox and modal side sheets. Stacked dialogs hide the work
they interrupt, and make it unclear what Escape or a click on the scrim closes.

- To create something a dialog's field selects, put the create button on the
  page, beside the button that opens the dialog. The keyset editor's Listings
  section has Create vendor and Create region buttons beside Add listing.
- To warn about a consequence or unsaved changes, show the message inside the
  open dialog.
- When one dialog leads to another, close the first before opening the next.

The only exception is the picker a date or time field opens, such as the
modal date picker on windows narrower than 1240px, because it is part of
entering that field's value.

## Lightbox

`Lightbox` displays images one at a time over a full-screen scrim. Supply
`open`, `onClose`, `images`, the current `index`, and `onIndexChange`. Give each
image a descriptive `title`, its `src`, and meaningful `alt` text. The caller
owns the trigger, open state, and index. The image fits without cropping or
enlargement beyond its native size; Close, Escape, and clicking the scrim
return focus to the trigger. Scrim dismissal requires both press and release
outside the image, so dragging across it does not close the viewer.
The original image opens in a new tab, and remains available if loading fails.

With several images, arrow buttons at the edges and the left and right arrow
keys move between them, stopping at the first and last. An unavailable arrow
uses `aria-disabled` so that it keeps focus. Each move announces the image's
title and position. The previous image stays until the new one has loaded, then
they crossfade while sliding in the direction of travel; reduced motion keeps
only the crossfade. If loading takes longer than 200ms, a loading indicator
slides in to replace the previous image, then gives way to the new one in the
same way. The first image and its indicator fade in without sliding. Once an
image reached by moving has loaded, the lightbox preloads the following image in
that direction. Pass only images that belong to one sequence: a keyset's
sales image opens on its own, apart from its supplemental images.

Provide a separate text alternative for complex charts where their data is
available; an image description alone cannot convey detailed data.

## Dialog content

```tsx
import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";

<Dialog open={open} onClose={() => setOpen(false)}>
  {({ close, requestClose }) => (
    <DialogContent
      title="Discard changes?"
      description="Your edits will be lost."
      heroIcon={<MdSymbol size={24}>warning</MdSymbol>}
      actions={
        <>
          <Button color="text" autoFocus onClick={() => close()}>
            Keep editing
          </Button>
          <Button color="filled" onClick={() => requestClose("discard")}>
            Discard
          </Button>
        </>
      }
    >
      <p>Do you want to discard your unsaved changes?</p>
    </DialogContent>
  )}
</Dialog>;
```

`close(returnValue)` closes directly. `requestClose(returnValue)` first fires
the cancel event, allowing `onCancel` to prevent dismissal for unsaved changes.
Use native `<form method="dialog">` buttons when the form's submit value should
be the dialog's return value. The parent should synchronize its `open` state in
`onClose`.

The dialog and its content are separate so callers can supply arbitrary content
and action controls while reusing the title, description, body, and action
layout. Dialogs are at most 560px wide and should contain no more than two actions.
Dialogs containing forms size to their contents, bounded by the viewport, while
other dialogs retain a 280px minimum width.
They default to the native dialog role, which suits forms and other workflows.
Pass `variant="alert"` for interruptions that need a response, such as
confirmations; it uses the alert-dialog role. Alert dialogs reset density
to `medium`; standard dialogs inherit it unless they pass `density` (see
[Component density](density.md#where-density-applies)). Titles use the
headline-small typography token; supporting text and body content use body-medium.
The optional `heroIcon` is
decorative, centered above the title at 24px in `secondary`, and should not repeat information already
conveyed by the title. Dialogs with a hero icon center the title while keeping
supporting text start-aligned; without one, the title is start-aligned. Provide
a visible title with `DialogContent` or an explicit
`aria-label`. When preventing a close request, show why the dialog remains
open and associate that message with the relevant control.

Use `headerContent` for controls such as tabs that should stay visible below
the description while the body scrolls.

Use `error` for an action failure that belongs inside the dialog. It is
announced as an alert and appears in the error colour opposite the actions,
wrapping as needed.
Keep the error message concise and retain any input needed for a retry.

Set `fullBleed` on `DialogContent` for edge-to-edge content. Its slot remains
scrollable and has no component padding; add insets inside the content itself
when needed. The content slot scrolls when its contents exceed the available
space, and automatically displays 1px top and bottom dividers while overflowing.

Exit motion uses native discrete top-layer transitions where supported and
waits for finite exit animations before closing elsewhere. The content surface
is revealed by a separate height-animated container where supported, so the
scrollable body keeps its final layout throughout the animation. Reduced-motion
settings remove the scale and height movement. Outside dismissal remains available in browsers
without `closedby` support; the fallback requires both pointer press and release
outside the dialog.

The preferences dialog also animates between the measured heights of its tab
panels, keeping the actions visible and preserving scrolling when content
overflows. It skips this resizing when reduced motion is requested.

The component is adapted from
[EskiMojo14/eskimojo's dialog](https://github.com/EskiMojo14/eskimojo/tree/bb4776b4d2060e4dfebc57dc79dc37899b6cce3e/src/shared/components/dialog).

## Simple confirmations

The app shell provides `ConfirmProvider` for simple yes/no decisions. Call
`useConfirm` in a component beneath it:

```tsx
import { useConfirm } from "#/shared/components/confirm/context";

const confirm = useConfirm();

async function removeItem() {
  const confirmed = await confirm({
    title: "Remove this item?",
    description: "The item will no longer appear in the catalogue.",
    confirmLabel: "Remove item",
  });
  if (!confirmed) return;
  // Check that the item is still current, then perform the removal.
}
```

Confirmation resolves to `true`; Cancel, Escape, caller unmount, provider
unmount, or an aborted optional `signal` resolve to `false`. Clicking the
backdrop does not dismiss a confirmation. Concurrent requests are queued in
order, and the next opens after the previous dialog's exit. A hook outside the
provider throws. The safe action receives initial focus and the browser restores
focus when the dialog closes.

Set `destructive: true` for irreversible actions to colour the confirmation
button with the error and on-error theme tokens. Explain the consequences in
the description; colour alone must not convey the risk.

Pass `content` to show something below the description, such as a preview of
what the action will publish. Keep interactive elements out of it.

The caller owns the action and its success or error feedback. After awaiting,
check that the target and relevant data are still current. Pass an
`AbortSignal` when a pending request becomes invalid before its caller
unmounts. For forms or mutations needing progress and inline errors inside the
dialog, use `Dialog` directly instead.
