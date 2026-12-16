export type ThumbnailLoading = "priority" | "eager" | "lazy";

const priorityCount = 2;
const eagerCount = 8;

// The first results are likely above the fold, and one is usually the page's LCP image.
export function thumbnailLoadingAt(index: number): ThumbnailLoading {
  if (index < priorityCount) return "priority";
  return index < eagerCount ? "eager" : "lazy";
}

export function thumbnailLoadingProps(loading: ThumbnailLoading) {
  if (loading === "priority") return { fetchPriority: "high" } as const;
  return loading === "lazy" ? ({ loading: "lazy" } as const) : {};
}
