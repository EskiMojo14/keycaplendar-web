import type { MouseEvent } from "react";

/** Whether a link click will navigate the current page to a new destination. */
export function isLinkNavigationClick(event: MouseEvent<HTMLAnchorElement>) {
  const link = event.currentTarget;
  return !(
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    link.getAttribute("aria-current") === "page" ||
    (link.target !== "" && link.target !== "_self")
  );
}
