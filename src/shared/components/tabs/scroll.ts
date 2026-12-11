export function revealTab(list: HTMLElement, tab: HTMLElement) {
  const listRect = list.getBoundingClientRect();
  const tabRect = tab.getBoundingClientRect();
  const startX = listRect.left + list.clientLeft;
  const endX = startX + list.clientWidth;
  const startY = listRect.top + list.clientTop;
  const endY = startY + list.clientHeight;
  const left = tabRect.left < startX ? tabRect.left - startX : Math.max(0, tabRect.right - endX);
  const top = tabRect.top < startY ? tabRect.top - startY : Math.max(0, tabRect.bottom - endY);

  // scrollIntoView also changes the browser's sequential focus starting point.
  list.scrollBy({ left, top, behavior: "instant" });
}
