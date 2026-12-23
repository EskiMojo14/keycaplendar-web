export const tabs = ["summary", "timelines", "status", "shipped", "duration", "vendors"] as const;

export type Tab = (typeof tabs)[number];

export const panelId = "statistics-tab-content";
