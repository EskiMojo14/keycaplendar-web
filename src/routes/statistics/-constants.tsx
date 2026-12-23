import * as v from "valibot";

export const tabs = ["summary", "timelines", "status", "shipped", "duration", "vendors"] as const;

export type Tab = (typeof tabs)[number];

export const panelId = "statistics-tab-content";

/** Tabs whose statistics are built; the rest show a placeholder without filters. */
export const builtTabs = new Set<Tab>(["status"]);

/** How far back statistics reach, counted in whole months from the current one. */
export const statisticsWindowSchema = v.picklist(["1y", "2y", "5y", "all"]);
export type StatisticsWindow = v.InferOutput<typeof statisticsWindowSchema>;
export const defaultStatisticsWindow: StatisticsWindow = "2y";

const windowYears: Record<Exclude<StatisticsWindow, "all">, number> = { "1y": 1, "2y": 2, "5y": 5 };

/**
 * The first day a window covers, as an ISO date: the start of the month the given number of
 * years before `today`'s month, or `undefined` for every set.
 */
export function statisticsWindowStart(window: StatisticsWindow, today: string) {
  if (window === "all") return undefined;
  const [year = 0, month = 1] = today.split("-").map(Number);
  return `${String(year - windowYears[window]).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
}

export const statisticsGroupBySchema = v.picklist([
  "profile",
  "designer",
  "vendor",
  "manufacturer",
  "material",
]);
export type StatisticsGroupBy = v.InferOutput<typeof statisticsGroupBySchema>;
export const defaultStatisticsGroupBy: StatisticsGroupBy = "profile";
