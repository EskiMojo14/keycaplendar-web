/**
 * Identifies the scrolling results pane of Explore, Search and My Sets, so the router restores its
 * position on history navigation and resets it when a navigation resets scroll.
 */
export const resultsPaneScrollId = "keyset-results";

export const resultsPaneSelector = `[data-scroll-restoration-id="${resultsPaneScrollId}"]`;
