/** Marks a filter change, so the list's rows move into place instead of jumping. */
export const reviewFilterTransitionType = "review-filter";

const reviewPath = /^\/manage\/review(?:\/|$)/;
const trailingSlashes = /\/+$/;

/**
 * Adds `review-detail` when navigation changes the review page's open item,
 * so wide layouts can animate only the detail pane. Manage's own direction
 * still slides the page where only one pane shows.
 */
export function reviewTransitionTypes(from: string, to: string) {
  if (!reviewPath.test(from) || !reviewPath.test(to)) return [];
  if (from.replace(trailingSlashes, "") === to.replace(trailingSlashes, "")) return [];
  return ["review-detail"];
}
