export function isPopoverOpen(popover: HTMLElement) {
  return (
    popover.classList.contains(":popover-open") ||
    (CSS.supports("selector(:popover-open)") && popover.matches(":popover-open"))
  );
}

export function positionPopover(
  popover: HTMLElement,
  anchor: HTMLElement,
  align: "start" | "end" = "start",
) {
  if (!isPopoverOpen(popover)) return;
  const target = anchor.getBoundingClientRect();
  popover.style.setProperty("--popover-anchor-width", `${target.width}px`);
  if (CSS.supports("position-area: block-end")) return;

  const popup = popover.getBoundingClientRect();
  const endAligned = (align === "end") !== (getComputedStyle(anchor).direction === "rtl");
  let left = endAligned ? target.right - popup.width : target.left;
  if (left < 8 || left + popup.width > window.innerWidth - 8) {
    left = endAligned ? target.left : target.right - popup.width;
  }
  let top = target.bottom + 4;
  if (top + popup.height > window.innerHeight - 8) top = target.top - popup.height - 4;
  popover.style.setProperty(
    "--menu-left",
    `${Math.max(8, Math.min(left, window.innerWidth - popup.width - 8))}px`,
  );
  popover.style.setProperty(
    "--menu-top",
    `${Math.max(8, Math.min(top, window.innerHeight - popup.height - 8))}px`,
  );
}
