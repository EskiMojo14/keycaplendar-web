import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Pane } from "#/shared/components/pane/pane";

const bem = BEMHelper("statistics-page");

export interface StatisticsPageProps {
  children: ReactNode;
  /** The filter sheet, shown beside the content on wide windows. */
  sheet?: ReactNode;
}

/** Lays out statistics in a scrolling pane beside their filter sheet. */
export function StatisticsPage({ children, sheet }: StatisticsPageProps) {
  return (
    <div {...bem()}>
      <Pane {...bem({ element: "content" })}>{children}</Pane>
      {sheet}
    </div>
  );
}
