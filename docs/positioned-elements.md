# Absolutely positioned elements

The application scrolls inside `.navigation-rail-layout__content`, not the
document. That scroll container clips only descendants whose containing block
is inside it. An element with `position: absolute` uses its nearest positioned
ancestor as its containing block, or the page when there is none. If no ancestor
inside the scroll container is positioned, the element escapes the clipping. It
then takes its in-flow position far down the content and extends the document,
giving the page a second scrollbar.

This most often affects content that is visually hidden but still read by
assistive technology, such as a fieldset's `<legend>`, a live-region `<output>`
or a search field's label. These use `position: absolute` with a 1px clipped
box, so they're invisible while extending the page.

## Rules

- Give every absolutely positioned element a positioned ancestor within its own
  component. Usually that's the component's root, with `position: relative`.
  Don't rely on whoever renders the component to provide one.
- If an element must stay positioned against the page, as the snackbar host
  does to leave the main layout's flow, set its insets, such as
  `inset: 0 auto auto 0`, so its in-flow position can't place it beyond the
  page.
- Fixed-position elements, popovers and dialogs in the top layer don't
  contribute to the document's scrollable area, so they don't need this.

## Checking a component

Render the component below a tall spacer inside a short `overflow: auto`
container, then check that `document.documentElement.scrollHeight` doesn't
exceed `innerHeight`. The imprecise date picker's browser tests do this for
each precision.

To find the element responsible on a live page, list descendants of the scroll
container that are absolutely positioned with no positioned ancestor inside it:

```js
const scroller = document.querySelector(".navigation-rail-layout__content");
[...scroller.querySelectorAll("*")].filter((element) => {
  if (getComputedStyle(element).position !== "absolute") return false;
  for (let parent = element.parentElement; parent !== scroller; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.position !== "static" || style.transform !== "none" || style.contain !== "none") {
      return false;
    }
  }
  return true;
});
```
