/**
 * Identifies a page's scrolling pane, so the router restores its position on history navigation
 * and resets it when a navigation resets scroll. A page has at most one pane.
 */
export const paneScrollId = "pane";

export const paneSelector = `[data-scroll-restoration-id="${paneScrollId}"]`;
