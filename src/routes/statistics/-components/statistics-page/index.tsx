import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { paneScrollId } from "#/shared/components/pane";
import { PaneFooter } from "#/shared/components/pane/footer";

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
      <div
        {...bem({ element: "content", extra: "pane" })}
        data-scroll-restoration-id={paneScrollId}
      >
        {children}
        <PaneFooter />
      </div>
      {sheet}
    </div>
  );
}
