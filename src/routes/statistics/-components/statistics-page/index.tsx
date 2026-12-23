import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

const bem = BEMHelper("statistics-page");

export interface StatisticsPageProps {
  children: ReactNode;
  /** The filter sheet, shown beside the content on wide windows. */
  sheet?: ReactNode;
}

/** Lays out statistics beside their filter sheet. */
export function StatisticsPage({ children, sheet }: StatisticsPageProps) {
  return (
    <div {...bem()}>
      <div {...bem({ element: "content" })}>{children}</div>
      {sheet}
    </div>
  );
}
