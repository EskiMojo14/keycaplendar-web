const scrollable = /auto|scroll/;

/** Whether an element, or an ancestor inside `root`, has content to scroll to horizontally. */
export function isInHorizontalScroller(target: Element, root: Element | null) {
  for (
    let element: Element | null = target;
    element && element !== root;
    element = element.parentElement
  ) {
    if (
      element.scrollWidth > element.clientWidth &&
      scrollable.test(getComputedStyle(element).overflowX)
    ) {
      return true;
    }
  }
  return false;
}
