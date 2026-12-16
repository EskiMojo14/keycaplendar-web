export function isPopoverOpen(popover: HTMLElement) {
  return (
    popover.classList.contains(":popover-open") ||
    (CSS.supports("selector(:popover-open)") && popover.matches(":popover-open"))
  );
}

interface PopoverPositionOptions {
  constrainToAnchorSide?: boolean;
}

export function positionPopover(
  popover: HTMLElement,
  anchor: HTMLElement,
  align: "start" | "end" = "start",
  { constrainToAnchorSide = false }: PopoverPositionOptions = {},
) {
  if (!isPopoverOpen(popover)) return;
  const target = anchor.getBoundingClientRect();
  popover.style.setProperty("--popover-anchor-width", `${target.width}px`);
  const popupStyle = getComputedStyle(popover);
  const gap = Number.parseFloat(popupStyle.getPropertyValue("--popover-gap")) || 0;
  let above = popupStyle.getPropertyValue("--popover-side").trim() === "above";
  const nativeAnchoring = CSS.supports("position-area: block-end");
  if (constrainToAnchorSide) {
    const spaceAbove = Math.max(0, target.top - gap - 8);
    const spaceBelow = Math.max(0, window.innerHeight - target.bottom - gap - 8);
    popover.style.removeProperty("--menu-max-height");
    const maxHeight = Number.parseFloat(getComputedStyle(popover).maxBlockSize);
    const desiredHeight = Math.min(
      popover.scrollHeight,
      Number.isNaN(maxHeight) ? Infinity : maxHeight,
    );
    above = desiredHeight > spaceBelow && spaceAbove > spaceBelow;
    const availableSpace = above ? spaceAbove : spaceBelow;
    popover.style.setProperty("--menu-max-height", `${availableSpace}px`);
    popover.style.setProperty(
      "--popover-position-area",
      above ? "block-start span-inline-end" : "block-end span-inline-end",
    );
  } else if (above && (!nativeAnchoring || !CSS.supports("max-block-size: stretch"))) {
    const spaceAbove = target.top - gap - 8;
    const spaceBelow = window.innerHeight - target.bottom - gap - 8;
    above = spaceAbove >= 64 || spaceAbove >= spaceBelow;
    const availableSpace = above ? spaceAbove : spaceBelow;
    popover.style.setProperty("--menu-max-height", `${Math.max(0, availableSpace)}px`);
  }
  if (nativeAnchoring) return;

  const popup = popover.getBoundingClientRect();
  const popupAlign = popupStyle.getPropertyValue("--popover-align").trim() || align;
  const endAligned = (popupAlign === "end") !== (getComputedStyle(anchor).direction === "rtl");
  const offset = Number.parseFloat(popupStyle.getPropertyValue("--popover-align-offset")) || 0;
  let left = endAligned ? target.right - popup.width : target.left;
  if (left < 8 || left + popup.width > window.innerWidth - 8) {
    left = endAligned ? target.left : target.right - popup.width;
  } else {
    left += endAligned ? offset : -offset;
  }
  let top = above ? target.top - popup.height - gap : target.bottom + gap;
  if (!constrainToAnchorSide) {
    if (above && top < 8) top = target.bottom + gap;
    else if (!above && top + popup.height > window.innerHeight - 8)
      top = target.top - popup.height - gap;
  }
  popover.style.setProperty(
    "--menu-left",
    `${Math.max(8, Math.min(left, window.innerWidth - popup.width - 8))}px`,
  );
  popover.style.setProperty(
    "--menu-top",
    `${Math.max(8, Math.min(top, window.innerHeight - popup.height - 8))}px`,
  );
}
